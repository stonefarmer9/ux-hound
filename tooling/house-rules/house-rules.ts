// The bans Oxlint has no stable rule for (decision 0007). When it gains one,
// delete ours.
import { parseSync, Visitor, type Node, type ParseResult } from "oxc-parser";

export type Problem = {
  path: string;
  line: number;
  column: number;
  rule: string;
  message: string;
  advice: string;
};

type HouseRule = {
  name: string;
  message: string;
  advice: string;
  onlyInPurePackages: boolean;
  /** Returns the position in the source of each thing that breaks the rule. */
  find: (source: ParseResult) => number[];
};

const PURE_PACKAGE = /^packages\/(?:core|rules|report|vite)\//;

function findTypeGuards({ program }: ParseResult): number[] {
  const found: number[] = [];
  new Visitor({
    TSTypePredicate(node) {
      // Without a type it is only `asserts value`, which claims nothing.
      if (node.typeAnnotation !== null) found.push(node.start);
    },
  }).visit(program);
  return found;
}

// `a!: string` promises a value the compiler never sees being set.
function findDefiniteAssignments({ program }: ParseResult): number[] {
  const found: number[] = [];
  const check = (node: { definite?: boolean; start: number }) => {
    if (node.definite) found.push(node.start);
  };
  new Visitor({ PropertyDefinition: check, VariableDeclarator: check }).visit(
    program,
  );
  return found;
}

function findDisableComments({ comments }: ParseResult): number[] {
  return comments
    .filter(({ value }) => /\b(?:oxlint|eslint)-disable/.test(value))
    .map(({ start }) => start);
}

// Lists where Date and Math are safe and reports the rest, so giving them
// another name (`const D = Date`) can't hide a call.
function findUnpredictableValues({ program }: ParseResult): number[] {
  const safe = new Set<number>();
  const allow = (node: Node) => {
    if (node.type === "Identifier") safe.add(node.start);
  };
  const found: number[] = [];
  new Visitor({
    NewExpression({ callee, arguments: [first] }) {
      // `new Date(...values)` reads the time when values is empty.
      if (first && first.type !== "SpreadElement") allow(callee);
    },
    // Oxlint bans Date.now and Math.random. The other members are predictable.
    MemberExpression({ object, property, computed }) {
      // Date[key] could be Date.now, but Oxlint reads the key in Date["now"].
      if (!computed || property.type === "Literal") allow(object);
      if (!computed) allow(property);
    },
    BinaryExpression({ operator, right }) {
      if (operator === "instanceof") allow(right);
    },
    Property({ key, computed, shorthand }) {
      if (!computed && !shorthand) allow(key);
    },
    TSPropertySignature({ key, computed }) {
      if (!computed) allow(key);
    },
    TSMethodSignature({ key, computed }) {
      if (!computed) allow(key);
    },
    TSTypeReference({ typeName }) {
      allow(typeName);
    },
    TSTypeQuery({ exprName }) {
      allow(exprName);
    },
    TSInterfaceHeritage({ expression }) {
      allow(expression);
    },
    Identifier({ name, start }) {
      const isUnpredictable = name === "Date" || name === "Math";
      if (isUnpredictable && !safe.has(start)) found.push(start);
    },
  }).visit(program);
  return found;
}

function findDynamicImports({ program }: ParseResult): number[] {
  const found: number[] = [];
  new Visitor({
    ImportExpression({ start }) {
      found.push(start);
    },
  }).visit(program);
  return found;
}

const HOUSE_RULES: HouseRule[] = [
  {
    name: "no-type-guards",
    message: "A custom type guard is a cast in disguise.",
    advice: "Parse the value with Zod, or narrow it where you use it.",
    onlyInPurePackages: false,
    find: findTypeGuards,
  },
  {
    name: "no-definite-assignment",
    message: "The ! here tells the compiler to trust us.",
    advice: "Give it a value where you declare it, or in the constructor.",
    onlyInPurePackages: false,
    find: findDefiniteAssignments,
  },
  {
    name: "no-disable-comments",
    message: "Lint rules can't be turned off in a comment.",
    advice: "Remove the comment and fix what the rule reports.",
    onlyInPurePackages: false,
    find: findDisableComments,
  },
  {
    name: "no-unpredictable-values",
    message:
      "Used this way, Date or Math can give a different value each time.",
    advice:
      "Take the time or random value as an argument. new Date(value) is fine.",
    onlyInPurePackages: true,
    find: findUnpredictableValues,
  },
  {
    name: "no-dynamic-import",
    message: "This package can't load code while it runs.",
    advice: "Use an ordinary import at the top of the file.",
    onlyInPurePackages: true,
    find: findDynamicImports,
  },
];

/** Checks one file. The path is relative to the repo and uses forward slashes. */
export function checkHouseRules(path: string, text: string): Problem[] {
  const source = parseSync(path, text);
  // Oxlint reports syntax errors, but a file we can't read must never pass.
  const [error] = source.errors;
  if (error !== undefined) {
    const advice = "Fix the syntax so the house rules can read this file.";
    const { message } = error;
    return [
      { path, line: 1, column: 1, rule: "house(syntax)", message, advice },
    ];
  }

  return HOUSE_RULES.filter(
    (rule) => !rule.onlyInPurePackages || PURE_PACKAGE.test(path),
  ).flatMap(({ name, message, advice, find }) =>
    find(source).map((start) => {
      const before = text.slice(0, start).split("\n");
      const column = (before.at(-1) ?? "").length + 1;
      const rule = `house(${name})`;
      return { path, line: before.length, column, rule, message, advice };
    }),
  );
}

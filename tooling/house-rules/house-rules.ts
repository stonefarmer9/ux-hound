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

function findDisableComments({ comments }: ParseResult): number[] {
  return comments
    .filter(({ value }) => /\b(?:oxlint|eslint)-disable/.test(value))
    .map(({ start }) => start);
}

// Lists where Date is safe and reports the rest, so giving it another name
// (`const D = Date`) can't hide a call.
function findCurrentTime({ program }: ParseResult): number[] {
  const safe = new Set<number>();
  const allow = (node: Node) => {
    if (node.type === "Identifier") safe.add(node.start);
  };
  const found: number[] = [];
  new Visitor({
    NewExpression({ callee, arguments: values }) {
      if (values.length > 0) allow(callee);
    },
    // Oxlint bans Date.now, and the rest, such as Date.UTC, are predictable.
    MemberExpression({ object, property, computed }) {
      allow(object);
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
    TSTypeReference({ typeName }) {
      allow(typeName);
    },
    Identifier({ name, start }) {
      if (name === "Date" && !safe.has(start)) found.push(start);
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
    name: "no-disable-comments",
    message: "Lint rules can't be turned off in a comment.",
    advice: "Remove the comment and fix what the rule reports.",
    onlyInPurePackages: false,
    find: findDisableComments,
  },
  {
    name: "no-current-time",
    message: "Used this way, Date can read the current time.",
    advice: "Take the time as an argument, and only use new Date(value).",
    onlyInPurePackages: true,
    find: findCurrentTime,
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

import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { beforeAll, expect, test } from "vitest";
import { z } from "zod";
import { ADVICE } from "./advice.ts";

// Every sample goes in one folder laid out like the repo, linted once with the
// real config. A rule that quietly stops matching looks green, so each sample
// names the rule that has to catch it.
type Sample = { path: string; code: string; rule?: string };

const root = join(import.meta.dirname, "..");
const pure = ["core", "rules", "report", "vite"];
const packages = [...pure, "collector", "tracer", "cli"];

const unknown = "declare const v: unknown; ";
const leak = 'const leak = JSON.parse("1"); ';

const banned = {
  "typescript(consistent-type-assertions)": [
    `${unknown}export const a = v as string;`,
    `${unknown}export const a = <string>v;`,
    `${unknown}\n// eslint-disable-next-line\nexport const a = v as string;`,
  ],
  "typescript(no-explicit-any)": [
    "export function a(v: any): void {}",
    "export function a(...v: any[]): void {}",
  ],
  "typescript(no-unsafe-assignment)": [`${leak}export const a: string = leak;`],
  "typescript(no-unsafe-argument)": [`${leak}export const a = isNaN(leak);`],
  "typescript(no-unsafe-return)": [`${leak}export const a = () => leak;`],
  "typescript(no-unsafe-call)": [`${leak}export const a: unknown = leak();`],
  "typescript(no-unsafe-member-access)": [
    `${leak}export const a: unknown = leak.size;`,
  ],
  "typescript(no-unsafe-function-type)": ["export type A = Function;"],
  "typescript(no-unsafe-class-instance-assignment)": [
    "class A { a = 1; } class B { a = 1; } export const a: A = new B();",
  ],
  "typescript(no-unsafe-declaration-merging)": [
    "export interface A { a: 1 } export class A {}",
  ],
  "typescript(no-unsafe-enum-assignment)": [
    "enum E { A } export function a(b: { e: E }) { b.e = 0; }",
  ],
  "typescript(no-unsafe-enum-comparison)": [
    "enum E { A } export const a = (e: E) => e === 0;",
  ],
  "typescript(no-unsafe-type-assertion)": [
    `${unknown}export const a = v as string;`,
  ],
  "typescript(no-unsafe-unary-minus)": ["export const a = (b: string) => -b;"],
  "typescript(no-non-null-assertion)": ["export const a = [1].at(0)!;"],
  "typescript(ban-ts-comment)": [
    "// @ts-ignore: a long enough reason\nexport const a = 1;",
    "// @ts-expect-error: a long enough reason\nexport const a: string = 1;",
    "// @ts-nocheck: a long enough reason\nexport const a = 1;",
  ],
  "import(no-default-export)": ["export default 1;"],
  "typescript(no-floating-promises)": [
    "Promise.resolve(1);",
    "void Promise.resolve(1);",
    "(async () => {})();",
  ],
  "typescript(switch-exhaustiveness-check)": [
    'export function a(b: "x" | "y") { switch (b) { case "x": break; } }',
    'export function a(b: "x" | "y") { switch (b) { case "x": break; default: } }',
  ],
  "house(no-type-guards)": [
    "export const a = (v: unknown): v is string => true;",
    "export function a(v: unknown): asserts v is string {}",
  ],
  "house(no-disable-comments)": [
    "/* oxlint-disable */ export const a = 1;",
    "/** oxlint-disable-next-line */\nexport const a = 1;",
    `/* oxlint-disable */ ${unknown}export const a = v as string;`,
    "export const a = 1; // eslint-disable-line no-console",
  ],
  "typescript(consistent-type-imports)": [
    'export type A = import("@ux-hound/cli").A;',
    'export type A = import("../../cli/src/a.ts").A;',
  ],
  "house(no-definite-assignment)": [
    "export class A { a!: string; }",
    "let a!: string; export const b = a;",
  ],
  "eslint(no-underscore-dangle)": ["export const _a = 1;"],
  "eslint(no-unmodified-loop-condition)": [
    "export function a(b: boolean) { while (b) { console.log(1); } }",
  ],
  "typescript(no-this-alias)": [
    "export function a(this: unknown) { const b = this; return () => b; }",
  ],
  "unicorn(no-thenable)": ["export const a = { then: 1 };"],
  "eslint(no-unsafe-optional-chaining)": [
    "export const a = (b?: { c: () => void }) => (b?.c)();",
  ],
  "eslint(no-unsafe-finally)": [
    "export function a() { try { return 1; } finally { return 2; } }",
  ],
  "house(syntax)": ["export const = 1;"],
};

const sideEffects = {
  "eslint(no-restricted-properties)": [
    "export const a = Date.now();",
    "export const a = Math.random();",
  ],
  "eslint(no-restricted-globals)":
    "console process fetch performance crypto globalThis global setTimeout setInterval setImmediate queueMicrotask requestAnimationFrame requestIdleCallback"
      .split(" ")
      .map((name) => `export const a: unknown = ${name};`),
  "import(no-nodejs-modules)": [
    'export { readFileSync } from "node:fs";',
    'export { readFileSync } from "fs";',
    'export { join } from "node:path";',
  ],
  "house(no-unpredictable-values)": [
    "export const a = new Date();",
    "export const a = Date();",
    "const D = Date; export const a = new D();",
    "export const a = { Date };",
    "export const a = (...v: [] | [number]) => new Date(...v);",
    'const k = "now"; export const a = Date[k]();',
    "const M = Math; export const a = M.random();",
    "export const a = Date().length;",
  ],
  "house(no-dynamic-import)": [
    'export const a = async (): Promise<unknown> => import("./b.ts");',
  ],
};

const allowed = [
  "export const a = { b: 1 } as const;",
  "export const a = { b: 1 } satisfies { b: number };",
  "export const a = (time: number): Date => new Date(time);",
  "export const a = (v: unknown) => v instanceof Date;",
  "export const a = Date.UTC(2026, 0);",
  "export const a = [1.5].map(Math.floor);",
  "export type A = { Date: Date }; export const a: A = { Date: new Date(0) };",
  "export function a(_v: unknown): asserts _v {}",
  "export type A = typeof Date;",
  "export interface A extends Date { a: 1 }",
  "export interface A { Math(): void }",
  "// Lint is strict here.\nexport const a = 1;",
];

// Breaks one Oxlint rule and one house rule, in any kind of file.
const breaksBoth = "export default 1; // eslint-disable-line";
const everywhere = [
  "a.ts",
  "tooling/deep/a.ts",
  "packages/report/src/results/a.ts",
  "packages/core/src/.hidden/a.ts",
  ...["test.ts", "tsx", "jsx", "js", "mts", "cts", "mjs"].map(
    (extension) => `packages/cli/src/a.${extension}`,
  ),
];

const mayImport = (from: string, to: string) =>
  from === "cli" || (to === "@ux-hound/core" && from !== "core");

const flatten = (table: Record<string, string[]>) =>
  Object.entries(table).flatMap(([rule, codes]) =>
    codes.map((code) => ({ rule, code })),
  );

const samples: Sample[] = [
  ...flatten(banned).map(({ rule, code }, index) => ({
    path: `packages/collector/src/banned-${index}.ts`,
    code,
    rule,
  })),
  ...flatten(sideEffects).flatMap(({ rule, code }, index) => [
    ...pure.map((name) => ({
      path: `packages/${name}/src/deep/effect-${index}.ts`,
      code,
      rule,
    })),
    { path: `packages/cli/src/effect-${index}.ts`, code },
  ]),
  ...["import(no-default-export)", "house(no-disable-comments)"].flatMap(
    (rule) => everywhere.map((path) => ({ path, code: breaksBoth, rule })),
  ),
  ...["eslint(no-restricted-properties)", "house(no-unpredictable-values)"].map(
    (rule) => ({
      path: "packages/core/src/a.tsx",
      code: "export const a = [Date.now(), new Date()];",
      rule,
    }),
  ),
  ...packages.flatMap((from) =>
    ["ux-hound", ...packages.map((to) => `@ux-hound/${to}`)]
      .filter((to) => to !== `@ux-hound/${from}`)
      .map((to, index) => ({
        path: `packages/${from}/src/deep/import-${index}.ts`,
        code: `export * from "${to}";`,
        ...(!mayImport(from, to) && { rule: "eslint(no-restricted-imports)" }),
      })),
  ),
  ...packages.flatMap((to, index) => [
    ...packages.map((from) => ({
      path: `packages/${from}/src/deep/inside-${index}.ts`,
      code: `export * from "../../../${to}/src/a.ts";`,
      rule: "eslint(no-restricted-imports)",
    })),
    ...packages.map((from) => ({
      path: `packages/${from}/src/deep/inside-name-${index}.ts`,
      code: `export * from "@ux-hound/${to}/src/a.ts";`,
      rule: "eslint(no-restricted-imports)",
    })),
    {
      path: `tooling/inside-${index}.ts`,
      code: `export * from "../packages/${to}/src/a.ts";`,
      rule: "eslint(no-restricted-imports)",
    },
    {
      path: `tooling/inside-name-${index}.ts`,
      code: `export * from "@ux-hound/${to}/src/a.ts";`,
      rule: "eslint(no-restricted-imports)",
    },
  ]),
  ...allowed.map((code, index) => ({
    path: `packages/core/src/allowed-${index}.ts`,
    code,
  })),
  { path: "vitest.config.ts", code: "export default {};" },
];

/** Lints files in a temporary folder that has the repo's real config. */
function lint(files: { path: string; code: string }[]) {
  const folder = fs.mkdtempSync(join(tmpdir(), "ux-hound-standards-"));
  const typeRoots = [join(root, "node_modules/@types")];
  const tsconfig = {
    extends: "./tsconfig.base.json",
    compilerOptions: { types: ["node"], typeRoots },
  };
  for (const file of [".oxlintrc.json", ".gitignore", "tsconfig.base.json"]) {
    fs.copyFileSync(join(root, file), join(folder, file));
  }
  fs.writeFileSync(join(folder, "tsconfig.json"), JSON.stringify(tsconfig));
  for (const { path, code } of files) {
    fs.mkdirSync(dirname(join(folder, path)), { recursive: true });
    fs.writeFileSync(join(folder, path), `${code}\n`);
  }

  const script = join(root, "tooling/lint.ts");
  const run = spawnSync(process.execPath, ["--no-warnings", script], {
    cwd: folder,
    encoding: "utf8",
  });
  fs.rmSync(folder, { recursive: true, force: true });
  return run;
}

let output = "";

beforeAll(() => {
  output = lint(samples).stdout;
}, 60_000);

const rulesReportedIn = (path: string) =>
  output
    .split("\n")
    .filter((line) => line.startsWith(`${path}:`))
    .map((line) => line.split(" ").at(1));

test.each(samples.filter(({ rule }) => rule !== undefined))(
  "$rule rejects $code in $path",
  ({ path, rule }) => {
    expect(rulesReportedIn(path)).toContain(rule);
  },
);

test.each(samples.filter(({ rule }) => rule === undefined))(
  "nothing rejects $code in $path",
  ({ path }) => {
    expect(rulesReportedIn(path)).toEqual([]);
  },
);

test("every problem says what to do instead", () => {
  const problems = output.trimEnd().split("\n\n");

  expect(problems.length).toBeGreaterThan(samples.length / 2);
  for (const problem of problems) expect(problem).toMatch(/\n {2}Instead: ./);
});

test("advice is ours where Oxlint has none, or recommends what we ban", () => {
  const advice = output.split("\n").filter((line) => line.includes("Instead:"));

  expect(advice.join("\n")).not.toMatch(
    /Write it the way|allow|this default export|regular type import|explicitly defining|with "@ts-|`void`|type guard|use a type annotation|safely|browser-compatible|local variable/,
  );
});

const askOxlint = (...args: string[]): unknown => {
  const bin = join(root, "node_modules/oxlint/bin/oxlint");
  const run = spawnSync(process.execPath, [bin, ...args], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: Infinity,
  });
  return JSON.parse(run.stdout);
};

test("every type aware rule we turn on has advice of ours", () => {
  const Rules = z.array(
    z.object({ value: z.string(), scope: z.string(), type_aware: z.boolean() }),
  );
  const Config = z.object({ rules: z.record(z.string(), z.unknown()) });
  const { rules: enabled } = Config.parse(askOxlint("--print-config"));
  const typeAware = Rules.parse(
    askOxlint("--rules", "--format", "json"),
  ).filter(
    ({ scope, value, type_aware }) =>
      type_aware && `${scope}/${value}` in enabled,
  );

  expect(typeAware.length).toBeGreaterThan(20);
  const missing = typeAware.filter(
    ({ scope, value }) => !ADVICE.has(`${scope}(${value})`),
  );
  expect(missing).toEqual([]);
});

const clean = { path: "packages/core/src/a.ts", code: "export const a = 1;" };

test("clean code passes, and folders that aren't ours are left alone", () => {
  const ignored = ["results", ".claude/worktrees/x", "node_modules/x", "dist"];
  const run = lint([
    clean,
    ...ignored.map((name) => ({ path: `${name}/a.ts`, code: breaksBoth })),
  ]);

  expect(run.stdout).toBe("");
  expect(run.status).toBe(0);
});

test.each([
  ["Oxlint", "export const a = [1].at(0)!;", "2:18 typescript"],
  ["house", "export const a = (_v: unknown): _v is 1 => true;", "2:33 house"],
])("one %s problem fails, and says where it is", (_name, code, where) => {
  const path = "packages/cli/src/a.ts";
  const run = lint([{ path, code: `export const b = 1;\n${code}` }]);

  expect(run.stdout).toContain(`${path}:${where}`);
  expect(run.stdout.match(/Instead:/g)).toHaveLength(1);
  expect(run.status).toBe(1);
});

test("a config inside a package can't loosen the rules", () => {
  const run = lint([
    { path: "packages/cli/.oxlintrc.json", code: "{}" },
    { path: "packages/cli/src/a.ts", code: "export default 1;" },
  ]);

  expect(run.stdout).toContain("import(no-default-export)");
  expect(run.status).toBe(1);
});

test("no ignore file or file name can hide code from Oxlint", () => {
  const code = "export default 1;";
  const run = lint([
    clean,
    { path: ".eslintignore", code: "listed.ts" },
    { path: "listed.ts", code },
    { path: "packages/cli/.gitignore", code: "nested.ts" },
    { path: "packages/cli/nested.ts", code },
    { path: "packages/cli/src/a.min.js", code },
  ]);

  expect(run.stdout).toMatch(/^listed.ts:1:8 import/m);
  expect(run.stdout).toMatch(/^packages\/cli\/nested.ts:1:8 import/m);
  expect(run.stdout).toMatch(/^packages\/cli\/src\/a.min.js:1:1 house/m);
});

test("a broken config fails with Oxlint's reason", () => {
  const run = lint([clean, { path: ".oxlintrc.json", code: "{ broken" }]);

  expect(run.stderr).toContain("Failed to parse oxlint configuration file");
  expect(run.status).toBe(1);
});

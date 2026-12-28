import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";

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
  "typescript(no-explicit-any)": ["export function a(v: any): void {}"],
  "typescript(no-unsafe-assignment)": [`${leak}export const a: string = leak;`],
  "typescript(no-unsafe-argument)": [`${leak}export const a = isNaN(leak);`],
  "typescript(no-unsafe-return)": [`${leak}export const a = () => leak;`],
  "typescript(no-unsafe-call)": [`${leak}export const a: unknown = leak();`],
  "typescript(no-unsafe-member-access)": [
    `${leak}export const a: unknown = leak.size;`,
  ],
  "typescript(no-unsafe-function-type)": ["export type A = Function;"],
  "typescript(no-non-null-assertion)": ["export const a = [1].at(0)!;"],
  "typescript(ban-ts-comment)": [
    "// @ts-ignore: a long enough reason\nexport const a = 1;",
    "// @ts-expect-error: a long enough reason\nexport const a: string = 1;",
    "// @ts-nocheck: a long enough reason\nexport const a = 1;",
  ],
  "import(no-default-export)": ["export default 1;"],
  "typescript(no-floating-promises)": ["Promise.resolve(1);"],
  "typescript(switch-exhaustiveness-check)": [
    'export function a(b: "x" | "y") { switch (b) { case "x": break; } }',
  ],
  "house(no-type-guards)": [
    "export const a = (v: unknown): v is string => true;",
    "export function a(v: unknown): asserts v is string {}",
  ],
  "house(no-disable-comments)": [
    "/* oxlint-disable */ export const a = 1;",
    `/* oxlint-disable */ ${unknown}export const a = v as string;`,
    "export const a = 1; // eslint-disable-line no-console",
  ],
  "eslint(no-restricted-imports)": [
    'export * from "@ux-hound/core/src/result.ts";',
    'export * from "../../core/src/result.ts";',
  ],
};

const sideEffects = {
  "eslint(no-restricted-properties)": [
    "export const a = Date.now();",
    "export const a = Math.random();",
  ],
  "eslint(no-restricted-globals)":
    "console process fetch performance crypto globalThis setTimeout setInterval setImmediate queueMicrotask"
      .split(" ")
      .map((name) => `export const a: unknown = ${name};`),
  "import(no-nodejs-modules)": [
    'export { readFileSync } from "node:fs";',
    'export { readFileSync } from "fs";',
  ],
  "house(no-current-time)": [
    "export const a = new Date();",
    "export const a = Date();",
    "const D = Date; export const a = new D();",
    "export const a = { Date };",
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
  "export type A = { Date: Date }; export const a: A = { Date: new Date(0) };",
  "// Lint is strict here.\nexport const a = 1;",
];

const mayImport = (from: string, to: string) =>
  from === "cli" || (to === "core" && from !== "core");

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
      path: `packages/${name}/src/effect-${index}.ts`,
      code,
      rule,
    })),
    { path: `packages/cli/src/effect-${index}.ts`, code },
  ]),
  ...packages.flatMap((from) =>
    packages
      .filter((to) => to !== from)
      .map((to) => ({
        path: `packages/${from}/src/imports-${to}.ts`,
        code: `export * from "@ux-hound/${to}";`,
        ...(!mayImport(from, to) && { rule: "eslint(no-restricted-imports)" }),
      })),
  ),
  ...allowed.map((code, index) => ({
    path: `packages/core/src/allowed-${index}.ts`,
    code,
  })),
  { path: "vitest.config.ts", code: "export default {};" },
];

let folder = "";
let output = "";

beforeAll(() => {
  folder = fs.mkdtempSync(join(tmpdir(), "ux-hound-standards-"));
  for (const { path, code } of samples) {
    fs.mkdirSync(dirname(join(folder, path)), { recursive: true });
    fs.writeFileSync(join(folder, path), `${code}\n`);
  }
  for (const file of [".oxlintrc.json", "tsconfig.base.json"]) {
    fs.copyFileSync(join(root, file), join(folder, file));
  }
  const typeRoots = [join(root, "node_modules/@types")];
  const tsconfig = {
    extends: "./tsconfig.base.json",
    compilerOptions: { types: ["node"], typeRoots },
  };
  fs.writeFileSync(join(folder, "tsconfig.json"), JSON.stringify(tsconfig));

  const script = join(root, "tooling/lint.ts");
  const run = spawnSync(process.execPath, ["--no-warnings", script], {
    cwd: folder,
    encoding: "utf8",
  });
  expect(run.stderr).toBe("");
  expect(run.status).toBe(1);
  output = run.stdout;
}, 60_000);

afterAll(() => {
  fs.rmSync(folder, { recursive: true, force: true });
});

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

test("advice never recommends something we ban", () => {
  const advice = output.split("\n").filter((line) => line.includes("Instead:"));

  expect(advice.join("\n")).not.toMatch(/with "@ts-|`void`|type guard/);
});

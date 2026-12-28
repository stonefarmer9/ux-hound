import { expect, test } from "vitest";
import {
  countChangedLines,
  findScopeProblem,
  type ChangedFile,
} from "./scope.ts";

const changed = (
  filename: string,
  details: Partial<ChangedFile> = {},
): ChangedFile => ({ filename, status: "modified", changes: 1, ...details });

const issue = (...paths: string[]) =>
  `## Problem\n\nSee \`docs/\`.\n\n## Allowed paths\n\n${paths.join("\n")}\n\n## Plan\n\n\`docs/plan.md\``;

const problemWith = (files: string[], ...paths: string[]) =>
  findScopeProblem(
    issue(...paths),
    files.map((name) => changed(name)),
  );

test("passes when every file is in an allowed folder or matches exactly", () => {
  const files = ["packages/core/src/a.ts", "package.json"];

  expect(
    problemWith(files, "- `packages/core/`, to fix types", "- `package.json`"),
  ).toBeUndefined();
  expect(
    problemWith(files, "- `package.json`, `packages/core/`"),
  ).toBeUndefined();
});

test("names each file outside, and says what to do", () => {
  const problem = problemWith(
    ["packages/core/a.ts", "README.md", "docs/plan.md"],
    "- `packages/core/`",
  );

  expect(problem).toContain('"README.md"');
  expect(problem).toContain('"docs/plan.md"');
  expect(problem).not.toContain('"packages/core/a.ts"');
  expect(problem).toMatch(/ask for the issue to be changed/i);
});

test.each([
  [
    "a folder with a similar name",
    "packages/core-extra/a.ts",
    "packages/core/",
  ],
  ["a file in a folder without a slash", "packages/core/a.ts", "packages/core"],
  ["a file with a longer name", "package.json.bak", "package.json"],
  ["a path that climbs out", "packages/core/../cli/a.ts", "packages/core/"],
  ["an allowed path that climbs out", "packages/cli/a.ts", "packages/core/../"],
  ["a folder of the same name elsewhere", "packages/x/src/a.ts", "src/"],
  ["a file of the same name elsewhere", "packages/x/a.json", "a.json"],
  ["a folder in different case", "SRC/a.ts", "src/"],
  ["everything", "a.ts", "/"],
  ["a pattern", "packages/cli/a.ts", "packages/*/"],
])("doesn't allow %s", (_name, file, path) => {
  expect(problemWith([file], `- \`${path}\``)).toContain(JSON.stringify(file));
});

const rename = (from: string, to: string) =>
  findScopeProblem(issue("- `packages/core/`"), [
    changed(to, { status: "renamed", previous_filename: from }),
  ]);

test("counts both ends of a rename", () => {
  expect(rename("packages/core/a.ts", "packages/core/b.ts")).toBeUndefined();
  expect(rename("packages/core/a.ts", "docs/a.ts")).toContain('"docs/a.ts"');
  expect(rename("docs/a.ts", "packages/core/a.ts")).toContain('"docs/a.ts"');
});

test.each([
  ["no section", "## Problem\n\n`packages/core/`"],
  ["an empty section", issue()],
  ["paths that aren't in backticks", issue("- packages/core/")],
  ["a commented out path", issue("<!-- `packages/core/` -->")],
  ["an empty issue", ""],
])("fails when the issue has %s", (_name, body) => {
  expect(findScopeProblem(body, [changed("packages/core/a.ts")])).toContain(
    "no allowed paths",
  );
});

test("reads the section whatever its line endings, case or heading level", () => {
  const body =
    "### allowed Paths\r\n\r\n- `a.ts`\r\n\r\n### Plan\r\n\r\n`b.ts`";

  expect(findScopeProblem(body, [changed("a.ts")])).toBeUndefined();
  expect(findScopeProblem(body, [changed("b.ts")])).toContain('"b.ts"');
});

test.each([
  ["in a comment over several lines", "<!--\n- `docs/`\n-->"],
  ["in a comment that never closes", "<!-- old: `docs/`"],
  ["under an indented heading", "  ## Plan\n\n`docs/`"],
  ["under an underlined heading", "Plan\n----\n\n`docs/`"],
  ["under an empty heading", "##\n\n`docs/`"],
  ["under a similar heading", "## Allowed paths we rejected\n\n`docs/`"],
])("ignores a path %s", (_name, text) => {
  const problem = problemWith(["docs/a.md"], "- `src/`", "", text);

  expect(problem).toContain('"docs/a.md"');
});

test("only starts at the real heading", () => {
  const before = `- [ ] Fails if there are no allowed paths
- [ ] \`docs/\` says so

## Allowed paths we rejected

\`docs/\`

\`\`\`md
## Allowed paths

- \`docs/\`
\`\`\`

`;
  const body = before + issue("- `src/`");

  expect(findScopeProblem(body, [changed("src/a.ts")])).toBeUndefined();
  expect(findScopeProblem(body, [changed("docs/a")])).toContain('"docs/a"');
});

test("allows what the issue's author would expect", () => {
  const paths = ["<!-- a note -->", "Only `src/` and", "", "`a.ts`."];

  expect(problemWith(["src/a..b.ts", "a.ts"], ...paths)).toBeUndefined();
  expect(
    findScopeProblem("## Allowed paths:\n`a.ts`", [changed("a.ts")]),
  ).toBeUndefined();
});

test("doesn't count the source of a copy as changed", () => {
  const copy = { status: "copied", previous_filename: "docs/a.md" };

  expect(
    findScopeProblem(issue("`src/`"), [changed("src/a.md", copy)]),
  ).toBeUndefined();
});

test("counts changed lines, apart from the lockfile and clean pages", () => {
  const files = [
    changed("packages/core/a.ts", { changes: 200 }),
    changed("a.ts", { changes: 100 }),
    changed("packages/rules/src/a.ts", { changes: 1 }),
    changed("pnpm-lock.yaml", { changes: 5000 }),
    changed("packages/rules/clean-pages/a.html", { changes: 900 }),
  ];

  expect(countChangedLines(files)).toBe(301);
});

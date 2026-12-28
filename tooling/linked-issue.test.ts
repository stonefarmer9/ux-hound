import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";

// Runs the script the way the workflow does, with everything in the environment.
function check(
  description: string,
  { author = "someone", labels = "[]" } = {},
) {
  const folder = mkdtempSync(join(tmpdir(), "ux-hound-linked-issue-"));
  const script = join(import.meta.dirname, "linked-issue.ts");
  const env = {
    ...process.env,
    PR_DESCRIPTION: description,
    PR_AUTHOR: author,
    PR_LABELS: labels,
  };
  const run = spawnSync(process.execPath, ["--no-warnings", script], {
    cwd: folder,
    encoding: "utf8",
    env,
  });
  const filesLeft = readdirSync(folder);
  rmSync(folder, { recursive: true, force: true });
  return {
    passed: run.status === 0,
    output: run.stdout + run.stderr,
    filesLeft,
  };
}

// scope/pull-request.test.ts covers which descriptions count as a link.
test.each([
  ["", "no linked issue"],
  ["Closes someone/else#12", "no linked issue"],
  ["Closes #12 and fixes #13", "2 linked issues: #12, #13"],
])("fails and says why: %j", (description, reason) => {
  const { passed, output } = check(description);

  expect(passed).toBe(false);
  expect(output).toContain(reason);
  expect(output).toContain("Closes #12");
});

test("leaves out pull requests that need no issue", () => {
  expect(check("", { author: "dependabot[bot]" }).passed).toBe(true);
});

test("treats a description that looks like a command as text", () => {
  const { passed, filesLeft } = check(
    'Closes #12 $(touch a) `touch b` "; touch c; ${{ github.token }}',
  );

  expect(passed).toBe(true);
  expect(filesLeft).toEqual([]);
});

test("fails if the workflow forgets to pass something in", () => {
  expect(check("Closes #12", { labels: "" }).passed).toBe(false);
});

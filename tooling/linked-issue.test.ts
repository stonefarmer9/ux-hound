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

test.each([
  "Closes #12",
  "fixes #12, which was annoying",
  "Resolves: #12",
  "close #12",
  "A stray ` here\n\nCloses #12\n\nand ` here",
  "## Summary\r\n\r\nCloses #12\r\n",
  "Closes #12. To repeat, this closes #12.",
  "<!-- a -->\nCloses #12\n<!-- b -->",
  "```\na\n```\nCloses #12\n```\nb\n```",
])("passes with one linked issue: %j", (description) => {
  expect(check(description).passed).toBe(true);
});

test.each([
  ["", "no linked issue"],
  ["Closes #", "no linked issue"],
  ["See #12", "no linked issue"],
  ["Discloses #12", "no linked issue"],
  ["Closes someone/else#12", "no linked issue"],
  ["<!-- Closes #12 -->", "no linked issue"],
  ["<!-- note\nCloses #12\n-->", "no linked issue"],
  ["```\na ` b\nCloses #12\n```", "no linked issue"],
  ["Refs #12", "no linked issue"],
  ["~~~\nCloses #12\n~~~", "no linked issue"],
  ["<!-- never closed\nCloses #12", "no linked issue"],
  ["Closes #12, close #13, fixed #14", "3 linked issues: #12, #13, #14"],
  ["Closes #12 and closes a/b#13", "2 linked issues: #12, a/b#13"],
  [
    "Closes #12 and closes https://github.com/a/b/issues/13",
    "2 linked issues: #12, https://github.com/a/b/issues/13",
  ],
  ["Write `Closes #12` at the top", "no linked issue"],
  ["Closes #12 and fixes #13", "2 linked issues: #12, #13"],
])("fails and says why: %j", (description, reason) => {
  const { passed, output } = check(description);

  expect(passed).toBe(false);
  expect(output).toContain(reason);
  expect(output).toContain("Closes #12");
});

test("leaves out Dependabot, and pull requests labelled planning", () => {
  expect(check("", { author: "dependabot[bot]" }).passed).toBe(true);
  expect(check("", { labels: '["bug","planning"]' }).passed).toBe(true);
});

test("isn't fooled by a similar name or label", () => {
  expect(check("", { author: "dependabot" }).passed).toBe(false);
  expect(check("", { author: "renovate[bot]" }).passed).toBe(false);
  expect(check("", { labels: '["not planning"]' }).passed).toBe(false);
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

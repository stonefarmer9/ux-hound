import { expect, test } from "vitest";
import { readPullRequest } from "./pull-request.ts";

const read = (
  PR_DESCRIPTION: string,
  { author: PR_AUTHOR = "someone", labels: PR_LABELS = "[]" } = {},
) => readPullRequest({ PR_DESCRIPTION, PR_AUTHOR, PR_LABELS });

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
])("finds the one linked issue: %j", (description) => {
  expect(read(description).issueNumber).toBe("12");
});

test.each([
  ["", []],
  ["Closes #", []],
  ["See #12", []],
  ["Discloses #12", []],
  ["<!-- Closes #12 -->", []],
  ["<!-- note\nCloses #12\n-->", []],
  ["<!-- never closed\nCloses #12", []],
  ["```\na ` b\nCloses #12\n```", []],
  ["~~~\nCloses #12\n~~~", []],
  ["Write `Closes #12` at the top", []],
  ["Refs #12", []],
  ["Closes someone/else#12", ["someone/else#12"]],
  ["Closes #12 and fixes #13", ["#12", "#13"]],
  ["Closes #12, close #13, fixed #14", ["#12", "#13", "#14"]],
  ["Closes #12 and closes a/b#13", ["#12", "a/b#13"]],
  [
    "Closes #12 and closes https://github.com/a/b/issues/13",
    ["#12", "https://github.com/a/b/issues/13"],
  ],
])("doesn't accept %j as one linked issue", (description, linkedIssues) => {
  const pullRequest = read(description);

  expect(pullRequest.linkedIssues).toEqual(linkedIssues);
  expect(pullRequest.issueNumber).toBeUndefined();
});

test("only Dependabot and the planning label need no issue", () => {
  expect(read("", { author: "dependabot[bot]" }).needsIssue).toBe(false);
  expect(read("", { labels: '["bug","planning"]' }).needsIssue).toBe(false);

  expect(read("").needsIssue).toBe(true);
  expect(read("", { author: "dependabot" }).needsIssue).toBe(true);
  expect(read("", { author: "renovate[bot]" }).needsIssue).toBe(true);
  expect(read("", { labels: '["not planning"]' }).needsIssue).toBe(true);
});

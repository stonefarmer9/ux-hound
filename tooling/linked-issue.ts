// Fails a pull request that doesn't link exactly one issue. Strangers write the
// description, so the workflow passes it in the environment, never in a command.
import { z } from "zod";

const PullRequest = z.object({
  PR_DESCRIPTION: z.string(),
  PR_AUTHOR: z.string(),
  PR_LABELS: z
    .string()
    .transform((labels): unknown => JSON.parse(labels))
    .pipe(z.array(z.string())),
});

// Comments, code blocks, and code within a paragraph. GitHub ignores links there.
const HIDDEN = /<!--.*?(?:-->|$)|```.*?```|~~~.*?~~~|`(?:(?!\n\s*\n)[^`])*`/gs;

// Every way GitHub lets a pull request close an issue, here or in another repo.
const LINK =
  /\b(?:close[sd]?|fix(?:es|ed)?|resolve[sd]?):?\s+((?:[\w.-]+\/[\w.-]+)?#\d+|https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+)\b/gi;

function findLinkedIssues(description: string): string[] {
  const links = description.replaceAll(HIDDEN, "").matchAll(LINK);
  return [...new Set([...links].flatMap(([, issue]) => issue ?? []))];
}

const pullRequest = PullRequest.parse(process.env);
const issues = findLinkedIssues(pullRequest.PR_DESCRIPTION);
const isExempt =
  pullRequest.PR_AUTHOR === "dependabot[bot]" ||
  // Only people with write access can add a label.
  pullRequest.PR_LABELS.includes("planning");

const linksHere = issues.some((issue) => issue.startsWith("#"));

if (!isExempt && !(linksHere && issues.length === 1)) {
  const found =
    issues.length < 2
      ? "no linked issue"
      : `${issues.length} linked issues: ${issues.join(", ")}`;
  console.error(`This pull request has ${found}.
Link exactly one in the description, such as "Closes #12". If there is no issue
yet, open one first. If it covers two, split it into two pull requests.`);
  process.exitCode = 1;
}

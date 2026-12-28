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

function findLinkedIssues(description: string): string[] {
  // GitHub ignores links in comments and code, so we do too.
  const visible = description.replaceAll(/<!--.*?-->|```.*?```|`[^`]*`/gs, "");
  const links = visible.matchAll(/\b(?:closes|fixes|resolves):?\s+(#\d+)\b/gi);
  return [...new Set([...links].flatMap(([, issue]) => issue ?? []))];
}

const pullRequest = PullRequest.parse(process.env);
const issues = findLinkedIssues(pullRequest.PR_DESCRIPTION);
const isExempt =
  pullRequest.PR_AUTHOR === "dependabot[bot]" ||
  // Only people with write access can add a label.
  pullRequest.PR_LABELS.includes("planning");

if (!isExempt && issues.length !== 1) {
  const found =
    issues.length === 0
      ? "no linked issue"
      : `${issues.length} linked issues: ${issues.join(", ")}`;
  console.error(`This pull request has ${found}.
Link exactly one in the description, such as "Closes #12". If there is no issue
yet, open one first. If it covers two, split it into two pull requests.`);
  process.exitCode = 1;
}

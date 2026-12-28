// What the checks need to know about a pull request. Strangers write its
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

/** Reads the pull request from the environment the workflow sets. */
export function readPullRequest(environment: NodeJS.ProcessEnv) {
  const pullRequest = PullRequest.parse(environment);
  const linkedIssues = findLinkedIssues(pullRequest.PR_DESCRIPTION);
  const [first] = linkedIssues;
  return {
    linkedIssues,
    /** The number of the one linked issue, if there is exactly one, in this repo. */
    issueNumber:
      linkedIssues.length === 1 && first?.startsWith("#")
        ? first.slice(1)
        : undefined,
    needsIssue:
      pullRequest.PR_AUTHOR !== "dependabot[bot]" &&
      // Only people with write access can add a label.
      !pullRequest.PR_LABELS.includes("planning"),
  };
}

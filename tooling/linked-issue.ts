// Fails a pull request that doesn't link exactly one issue.
import { readPullRequest } from "./scope/pull-request.ts";

const { linkedIssues, issueNumber, needsIssue } = readPullRequest(process.env);

if (needsIssue && issueNumber === undefined) {
  const found =
    linkedIssues.length < 2
      ? "no linked issue"
      : `${linkedIssues.length} linked issues: ${linkedIssues.join(", ")}`;
  console.error(`This pull request has ${found}.
Link exactly one in the description, such as "Closes #12". If there is no issue
yet, open one first. If it covers two, split it into two pull requests.`);
  process.exitCode = 1;
}

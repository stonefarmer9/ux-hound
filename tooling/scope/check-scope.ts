// Fails a pull request that changes files its issue doesn't allow. This file
// talks to GitHub, and scope.ts makes the decisions.
import { z } from "zod";
import { readPullRequest } from "./pull-request.ts";
import { ChangedFile, countChangedLines, findScopeProblem } from "./scope.ts";

const Settings = z.object({
  GITHUB_API_URL: z.string(),
  GITHUB_REPOSITORY: z.string(),
  GH_TOKEN: z.string(),
  PR_NUMBER: z.string().regex(/^\d+$/),
});
const Issue = z.object({
  body: z.string().nullable(),
  // Only there when the number belongs to a pull request.
  pull_request: z.unknown().optional(),
});

const PAGE_SIZE = 100;
// GitHub lists no more than this, so beyond it we can't see every file.
const MOST_FILES = 3000;
const MOST_LINES = 300;

async function askGitHub(path: string): Promise<unknown> {
  const settings = Settings.parse(process.env);
  const url = `${settings.GITHUB_API_URL}/repos/${settings.GITHUB_REPOSITORY}/${path}`;
  const response = await fetch(url, {
    headers: { authorization: `Bearer ${settings.GH_TOKEN}` },
  });
  if (!response.ok) {
    throw new Error(`GitHub answered ${response.status} for ${path}`);
  }
  return response.json();
}

async function listChangedFiles(page = 1): Promise<ChangedFile[]> {
  const { PR_NUMBER } = Settings.parse(process.env);
  const path = `pulls/${PR_NUMBER}/files?per_page=${PAGE_SIZE}&page=${page}`;
  const files = z.array(ChangedFile).parse(await askGitHub(path));
  if (files.length < PAGE_SIZE) return files;
  return [...files, ...(await listChangedFiles(page + 1))];
}

async function checkScope(issueNumber: string | undefined) {
  if (issueNumber === undefined) {
    return "Link exactly one issue, so this check knows which files may change.";
  }
  const issue = Issue.parse(await askGitHub(`issues/${issueNumber}`));
  // GitHub counts pull requests as issues, so one could list its own paths.
  if (issue.pull_request !== undefined) {
    return `#${issueNumber} is a pull request. Link the issue it is for instead.`;
  }
  const files = await listChangedFiles();
  if (files.length >= MOST_FILES) {
    return `This changes ${MOST_FILES} files or more, too many to check. Split it up.`;
  }

  const lines = countChangedLines(files);
  if (lines > MOST_LINES) {
    // GitHub shows a line that starts this way as a warning.
    console.log(
      `::warning::This changes ${lines} lines, and the aim is ${MOST_LINES} or fewer. Could it be split?`,
    );
  }
  return findScopeProblem(issue.body ?? "", files);
}

const { issueNumber, needsIssue } = readPullRequest(process.env);
const problem = needsIssue ? await checkScope(issueNumber) : undefined;
if (problem !== undefined) {
  console.error(problem);
  process.exitCode = 1;
}

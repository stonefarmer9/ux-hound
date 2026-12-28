import { execFile } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import type { ChangedFile } from "./scope.ts";

type GitHub = {
  issue?: string | null;
  isPullRequest?: boolean;
  files?: ChangedFile[];
  status?: number;
};

const file = (filename: string, changes = 1): ChangedFile => ({
  filename,
  status: "modified",
  changes,
});

/** Runs the script as the workflow does, against a stand-in for GitHub. */
async function check(
  description: string,
  { issue = "", isPullRequest = false, files = [], status = 200 }: GitHub,
  { author = "someone", labels = "[]" } = {},
) {
  const requests: string[] = [];
  const server = createServer(({ url = "", headers }, response) => {
    requests.push(`${headers.authorization} ${url}`);
    const { searchParams } = new URL(url, "http://x");
    const page = Number(searchParams.get("page") ?? 1);
    const size = Number(searchParams.get("per_page") ?? 30);
    const answer = url.includes("/issues/")
      ? { body: issue, ...(isPullRequest && { pull_request: {} }) }
      : files.slice((page - 1) * size, page * size);
    response.writeHead(status).end(JSON.stringify(answer));
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  const port = typeof address === "object" ? address?.port : undefined;
  const folder = mkdtempSync(join(tmpdir(), "ux-hound-scope-"));
  const script = join(import.meta.dirname, "check-scope.ts");
  const env = {
    ...process.env,
    GITHUB_API_URL: `http://127.0.0.1:${port}`,
    GITHUB_REPOSITORY: "a/b",
    GH_TOKEN: "token",
    PR_NUMBER: "7",
    PR_DESCRIPTION: description,
    PR_AUTHOR: author,
    PR_LABELS: labels,
  };
  const run = await new Promise<{ passed: boolean; output: string }>(
    (resolve) => {
      execFile(
        process.execPath,
        ["--no-warnings", script],
        { cwd: folder, env },
        (error, stdout, stderr) => {
          resolve({ passed: error === null, output: stdout + stderr });
        },
      );
    },
  );
  const filesLeft = readdirSync(folder);
  rmSync(folder, { recursive: true, force: true });
  server.close();
  return { ...run, requests, filesLeft };
}

const issue = "## Allowed paths\n\n- `src/`";

test("passes a pull request that stays in scope", async () => {
  const run = await check("Closes #12", { issue, files: [file("src/a.ts")] });

  expect(run.output).toBe("");
  expect(run.passed).toBe(true);
  expect(run.requests).toEqual([
    "Bearer token /repos/a/b/issues/12",
    "Bearer token /repos/a/b/pulls/7/files?per_page=100&page=1",
  ]);
});

const inScope = (count: number) =>
  Array.from({ length: count }, (_, index) => file(`src/${index}.ts`, 0));

test("fails and names files outside, whichever page they are on", async () => {
  const files = [file("docs/a.md"), ...inScope(200), file("docs/z.md")];
  const run = await check("Closes #12", { issue, files });

  expect(run.passed).toBe(false);
  expect(run.output).toContain('"docs/a.md"');
  expect(run.output).toContain('"docs/z.md"');
});

test("fails when GitHub may not have listed every file", async () => {
  const below = await check("Closes #12", { issue, files: inScope(2999) });
  const at = await check("Closes #12", { issue, files: inScope(3000) });

  expect(below.passed).toBe(true);
  expect(at.passed).toBe(false);
  expect(at.output).toContain("too many to check");
});

test("fails when the link is to a pull request, which could allow itself", async () => {
  const files = [file("src/a.ts")];
  const run = await check("Closes #7", { issue, isPullRequest: true, files });

  expect(run.passed).toBe(false);
  expect(run.output).toContain("#7 is a pull request");
});

test("fails when the issue is empty", async () => {
  const run = await check("Closes #12", { issue: null, files: inScope(1) });

  expect(run.passed).toBe(false);
  expect(run.output).toContain("no allowed paths");
});

test("warns over 300 changed lines, without failing", async () => {
  const at = await check("Closes #12", { issue, files: [file("src/a", 300)] });
  const over = await check("Closes #12", {
    issue,
    files: [file("src/a", 301)],
  });

  expect(at.output).toBe("");
  expect(over.output).toMatch(/^::warning::.*301 lines/);
  expect(over.passed).toBe(true);
});

test("fails without exactly one linked issue in this repo", async () => {
  for (const description of ["", "Closes #1 and closes #2", "Closes a/c#1"]) {
    const run = await check(description, { issue, files: [file("src/a.ts")] });
    expect(run.passed).toBe(false);
    expect(run.output).toContain("exactly one");
  }
});

test("fails, and says why, when GitHub can't answer", async () => {
  for (const status of [404, 500]) {
    const run = await check("Closes #12", { issue, status });
    expect(run.passed).toBe(false);
    expect(run.output).toContain(`GitHub answered ${status}`);
  }
});

test("leaves out Dependabot, and pull requests labelled planning", async () => {
  const files = [file("docs/a.md")];
  const bot = await check("", { files }, { author: "dependabot[bot]" });
  const planning = await check("", { files }, { labels: '["planning"]' });

  expect(bot.passed).toBe(true);
  expect(planning.passed).toBe(true);
});

test("treats text that looks like a command as text", async () => {
  const run = await check("Closes #12 $(touch a)", {
    issue: "## Allowed paths\n\n- `$(touch b)`\n- `src/`; touch c",
    files: [file("x\n::error::hello"), file("$(touch d)")],
  });

  expect(run.passed).toBe(false);
  expect(run.filesLeft).toEqual([]);
  // GitHub would act on a line that starts with ::
  expect(run.output).not.toMatch(/^::/m);
});

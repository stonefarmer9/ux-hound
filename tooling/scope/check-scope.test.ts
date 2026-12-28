import { execFile } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import type { ChangedFile } from "./scope.ts";

type GitHub = { issue?: string; files?: ChangedFile[]; status?: number };

const file = (filename: string, changes = 1): ChangedFile => ({
  filename,
  status: "modified",
  changes,
});

/** Runs the script as the workflow does, against a stand-in for GitHub. */
async function check(
  description: string,
  { issue = "", files = [], status = 200 }: GitHub,
  { author = "someone", labels = "[]" } = {},
) {
  const requests: string[] = [];
  const server = createServer(({ url = "" }, response) => {
    requests.push(url);
    const page = Number(new URL(url, "http://x").searchParams.get("page"));
    const answer = url.includes("/issues/")
      ? { body: issue }
      : files.slice((page - 1) * 100, page * 100);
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
  expect(run.requests[0]).toBe("/repos/a/b/issues/12");
});

test("fails and names a file outside, even on the second page", async () => {
  const inside = Array.from({ length: 100 }, (_, i) => file(`src/${i}.ts`));
  const files = [...inside, file("docs/a.md")];
  const run = await check("Closes #12", { issue, files });

  expect(run.passed).toBe(false);
  expect(run.output).toContain('"docs/a.md"');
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
  const run = await check("Closes #12", { issue, status: 500 });

  expect(run.passed).toBe(false);
  expect(run.output).toContain("500");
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

import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";

const script = join(import.meta.dirname, "enable-git-hooks.ts");
let folder = "";

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "ux-hound-hooks-"));
});

afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

// Node 22 may warn about running TypeScript, which isn't the script's own output.
const runScript = () =>
  spawnSync(process.execPath, ["--no-warnings", script], {
    cwd: folder,
    encoding: "utf8",
  });

test("points Git at .githooks", () => {
  execFileSync("git", ["init", "--quiet"], { cwd: folder });

  const { status } = runScript();

  const hooksPath = execFileSync(
    "git",
    ["config", "--local", "core.hooksPath"],
    { cwd: folder, encoding: "utf8" },
  );
  expect(status).toBe(0);
  expect(hooksPath.trim()).toBe(".githooks");
});

test("does nothing, quietly, when there is no Git folder", () => {
  const { status, stdout, stderr } = runScript();

  expect(status).toBe(0);
  expect(stdout).toBe("");
  expect(stderr).toBe("");
  expect(readdirSync(folder)).toEqual([]);
});

// In a linked worktree, .git is a file that points to the real folder.
test("fails when the .git file points nowhere, so nobody thinks hooks are on", () => {
  writeFileSync(join(folder, ".git"), "gitdir: ./missing\n");

  expect(runScript().status).not.toBe(0);
});

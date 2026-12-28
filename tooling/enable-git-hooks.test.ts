import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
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

const runScript = () =>
  spawnSync(process.execPath, [script], { cwd: folder, encoding: "utf8" });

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
  const { status, stdout } = runScript();

  expect(status).toBe(0);
  expect(stdout).toBe("");
  expect(readdirSync(folder)).toEqual([]);
});

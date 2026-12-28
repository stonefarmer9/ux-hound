import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { checkHouseRules, type Problem } from "./house-rules.ts";

// The folders Git ignores. Only the top results folder is one of them.
const IGNORED = new Set(["node_modules", "dist", "coverage"]);
const CODE = /\.[cm]?[jt]sx?$/;

function findCode(folder: string, ignored: Set<string>): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    // Folders starting with a dot hold guards and agents' worktrees.
    if (entry.isDirectory()) {
      const skip = entry.name.startsWith(".") || ignored.has(entry.name);
      return skip ? [] : findCode(path, IGNORED);
    }
    return CODE.test(entry.name) ? [path] : [];
  });
}

/** Checks every code file in the folder against the house rules. */
export function checkFiles(folder: string): Problem[] {
  return findCode(folder, new Set([...IGNORED, "results"])).flatMap((file) => {
    const path = relative(folder, file).split(sep).join("/");
    return checkHouseRules(path, readFileSync(file, "utf8"));
  });
}

import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { checkHouseRules, type Problem } from "./house-rules.ts";

const SKIPPED = new Set(["node_modules", "dist", "coverage", "results"]);
const CODE = /\.[cm]?[jt]sx?$/;

function findCode(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    // Folders starting with a dot hold guards and agents' worktrees.
    if (entry.isDirectory()) {
      const skip = entry.name.startsWith(".") || SKIPPED.has(entry.name);
      return skip ? [] : findCode(path);
    }
    return CODE.test(entry.name) ? [path] : [];
  });
}

/** Checks every code file in the folder against the house rules. */
export function checkFiles(folder: string): Problem[] {
  return findCode(folder).flatMap((file) => {
    const path = relative(folder, file).split(sep).join("/");
    return checkHouseRules(path, readFileSync(file, "utf8"));
  });
}

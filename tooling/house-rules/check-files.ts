import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { checkHouseRules, type Problem } from "./house-rules.ts";

// The same folders Oxlint leaves out, so nothing is only half checked. Of the
// results folders, that is only the top one.
const IGNORED = new Set([
  ".git",
  ".claude",
  "node_modules",
  "dist",
  "coverage",
]);
const CODE = /\.[cm]?[jt]sx?$/;

function findCode(folder: string, ignored: Set<string>): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) {
      return ignored.has(entry.name) ? [] : findCode(path, IGNORED);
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

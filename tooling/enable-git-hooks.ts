// Turns on the hooks in .githooks. Runs after every install, through "prepare".
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

// Someone may install from a downloaded copy, which has no Git folder.
if (existsSync(".git")) {
  execFileSync("git", ["config", "core.hooksPath", ".githooks"]);
}

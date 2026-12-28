// Runs Oxlint and then our house rules, and says what to do about each problem.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { z } from "zod";
import { ADVICE } from "./advice.ts";
import { checkFiles } from "./house-rules/check-files.ts";
import type { Problem } from "./house-rules/house-rules.ts";

const OxlintOutput = z.object({
  diagnostics: z.array(
    z.object({
      // Only syntax errors have no code.
      code: z.string().default("syntax"),
      message: z.string(),
      help: z.string().optional(),
      url: z.string().optional(),
      filename: z.string().default("."),
      labels: z
        .array(
          z.object({
            span: z.object({ line: z.number(), column: z.number() }),
          }),
        )
        .default([]),
    }),
  ),
});

function runOxlint(): Problem[] {
  const oxlint = join(import.meta.dirname, "../node_modules/oxlint/bin/oxlint");
  const run = spawnSync(
    process.execPath,
    [
      oxlint,
      "--disable-nested-config",
      "--no-ignore=vcs,cli",
      "--format",
      "json",
    ],
    {
      encoding: "utf8",
      maxBuffer: Infinity,
    },
  );
  // When Oxlint can't start, it explains why in plain text instead of JSON.
  if (!run.stdout.startsWith("{")) {
    throw new Error(`Oxlint didn't run.\n${run.stdout}${run.stderr}`);
  }
  const output = OxlintOutput.parse(JSON.parse(run.stdout));

  return output.diagnostics.map(
    ({ code, message, help, url, filename, labels }) => ({
      path: filename.replaceAll("\\", "/"),
      line: labels[0]?.span.line ?? 1,
      column: labels[0]?.span.column ?? 1,
      rule: code,
      message,
      advice:
        ADVICE.get(code) ??
        help ??
        `Write it the way ${url ?? "the Oxlint docs"} shows.`,
    }),
  );
}

const problems = [...runOxlint(), ...checkFiles(process.cwd())];
for (const { path, line, column, rule, message, advice } of problems) {
  console.log(`${path}:${line}:${column} ${rule}`);
  console.log(`  ${message}\n  Instead: ${advice}\n`);
}
if (problems.length > 0) process.exitCode = 1;

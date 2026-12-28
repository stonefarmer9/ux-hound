// Runs Oxlint and then our house rules, and says what to do about each problem.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { z } from "zod";
import { checkFiles } from "./house-rules/check-files.ts";
import type { Problem } from "./house-rules/house-rules.ts";

const NO_ANY =
  "Start with `unknown` where the value enters, then parse it with Zod.";
const NO_CASTS = "Don't cast. Parse outside data with Zod, or fix the type.";

// Oxlint gives no advice for these, or advice that breaks our own standards.
const ADVICE = new Map([
  ["typescript(consistent-type-assertions)", NO_CASTS],
  ["typescript(no-unsafe-type-assertion)", NO_CASTS],
  ["typescript(no-explicit-any)", NO_ANY],
  ["typescript(no-unsafe-argument)", NO_ANY],
  ["typescript(no-unsafe-assignment)", NO_ANY],
  ["typescript(no-unsafe-call)", NO_ANY],
  ["typescript(no-unsafe-member-access)", NO_ANY],
  ["typescript(no-unsafe-return)", NO_ANY],
  [
    "typescript(no-non-null-assertion)",
    "Check for the missing value, and handle it.",
  ],
  [
    "typescript(ban-ts-comment)",
    "Fix the type error. No comment may hide it, @ts-expect-error included.",
  ],
  [
    "typescript(no-floating-promises)",
    "Await it, or return it so the caller can.",
  ],
  [
    "typescript(switch-exhaustiveness-check)",
    "Add a case for each value it lists.",
  ],
  [
    "import(no-nodejs-modules)",
    "Do this in collector, tracer or cli, and pass the result in.",
  ],
  [
    "eslint(no-restricted-globals)",
    "Do this in collector, tracer or cli, and pass the result in.",
  ],
]);

const OxlintOutput = z.object({
  number_of_files: z.number(),
  diagnostics: z.array(
    z.object({
      code: z.string().default("oxlint"),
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
  const run = spawnSync(process.execPath, [oxlint, "--format", "json"], {
    encoding: "utf8",
    maxBuffer: Infinity,
  });
  // When Oxlint can't start, it explains why in plain text instead of JSON.
  if (!run.stdout.startsWith("{")) {
    throw new Error(`Oxlint didn't run.\n${run.stdout}${run.stderr}`);
  }
  const output = OxlintOutput.parse(JSON.parse(run.stdout));
  if (output.number_of_files === 0) throw new Error("Oxlint found no files.");

  return output.diagnostics.map(
    ({ code, message, help, url, filename, labels }) => ({
      path: filename.replaceAll("\\", "/"),
      line: labels[0]?.span.line ?? 1,
      column: labels[0]?.span.column ?? 1,
      rule: code,
      message,
      advice: ADVICE.get(code) ?? help ?? `See ${url ?? "the Oxlint docs"}`,
    }),
  );
}

const problems = [...runOxlint(), ...checkFiles(process.cwd())];
for (const { path, line, column, rule, message, advice } of problems) {
  console.log(`${path}:${line}:${column} ${rule}`);
  console.log(`  ${message}\n  Instead: ${advice}\n`);
}
if (problems.length > 0) process.exitCode = 1;

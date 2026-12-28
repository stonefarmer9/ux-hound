import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const folder = join(import.meta.dirname, "../.github/workflows");
const workflows = readdirSync(folder).map((name) => ({
  name,
  lines: readFileSync(join(folder, name), "utf8").split("\n"),
}));

describe.each(workflows)("$name", ({ lines }) => {
  // GitHub pastes ${{ }} into a command before it runs, so text a stranger
  // wrote could become part of it. In env, it stays text.
  test("only uses expressions as settings, never in a command", () => {
    const setting = /^\s*(?:- )?(?!run:|script:)[\w-]+: [^|>]/;
    const elsewhere = lines.filter(
      (line) => line.includes("${{") && !setting.test(line),
    );

    expect(elsewhere).toEqual([]);
  });

  test("pins every action to a full commit, and names its version", () => {
    const actions = lines.filter((line) => /\buses:/.test(line));

    expect(actions.length).toBeGreaterThan(0);
    for (const action of actions) {
      expect(action).toMatch(/uses: [\w/-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/);
    }
  });

  test("can only read", () => {
    expect(lines.join("\n")).toContain("\npermissions:\n  contents: read\n\n");
    expect(lines.filter((line) => /permissions:|: write/.test(line))).toEqual([
      "permissions:",
    ]);
  });
});

test("the check job waits for every other job", () => {
  const { lines = [] } =
    workflows.find(({ name }) => name === "check.yml") ?? {};
  const jobs = lines
    .slice(lines.indexOf("jobs:"))
    .flatMap((line) => /^ {2}([\w-]+):$/.exec(line)?.[1] ?? []);
  const others = jobs.filter((job) => job !== "check");

  expect(others.length).toBeGreaterThan(0);
  expect(lines).toContain(`    needs: [${others.join(", ")}]`);
  expect(lines).toContain("    if: ${{ always() }}");
});

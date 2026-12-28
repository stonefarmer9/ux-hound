import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const folder = join(import.meta.dirname, "../.github/workflows");
const workflows = readdirSync(folder).map((name) => ({
  name,
  lines: readFileSync(join(folder, name), "utf8").split("\n"),
}));

describe.each(workflows)("$name", ({ lines }) => {
  test("pins every action to a full commit, and names its version", () => {
    const actions = lines.filter((line) => /\buses:/.test(line));

    expect(actions.length).toBeGreaterThan(0);
    for (const action of actions) {
      expect(action).toMatch(/uses: [\w/-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/);
    }
  });

  test("can only read", () => {
    const text = lines.join("\n");

    expect(text).toContain("\npermissions:\n  contents: read\n\n");
    expect(text).not.toMatch(/permissions: \S|: write/);
  });
});

const check = workflows.find(({ name }) => name === "check.yml")?.lines ?? [];
const linesWith = (text: string) =>
  check.filter((line) => line.includes(text)).map((line) => line.trim());

// These two lists are exact on purpose. One wrong word here could turn a failing
// pull request green, so changing either should be a decision.
test("runs these commands, and nothing can excuse a failure", () => {
  expect(linesWith("run:")).toEqual([
    "- run: pnpm install --frozen-lockfile",
    "- run: pnpm check",
    "- run: pnpm install --frozen-lockfile",
    "run: node tooling/linked-issue.ts",
    "- run: pnpm install --frozen-lockfile",
    "run: node tooling/scope/check-scope.ts",
    "run: |",
  ]);
  expect(linesWith("gh api")).toEqual([
    'gh api "repos/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID/jobs?per_page=100" > jobs.json',
  ]);
  expect(check.slice(-4).map((line) => line.trim())).toEqual([
    `jq --exit-status '[.jobs[] | select(.name != "check") | .conclusion] | length > 1 and all(. == "success")' jobs.json`,
    "env:",
    "GH_TOKEN: ${{ github.token }}",
    "",
  ]);
  expect(linesWith("if:")).toEqual([
    "- if: github.event_name == 'pull_request'",
    "- if: github.event_name == 'pull_request'",
    "if: ${{ always() }}",
  ]);
  expect(linesWith("continue-on-error")).toEqual([]);
  expect(linesWith("persist-credentials: false")).toHaveLength(3);
});

// GitHub pastes ${{ }} in before anything runs, so in a command, text a stranger
// wrote could become part of it. All of these are settings, where it stays text.
test("only uses these expressions, none of them in a command", () => {
  expect(linesWith("${{")).toEqual([
    "group: check-${{ github.event.pull_request.number || github.sha }}",
    "runs-on: ${{ matrix.os }}",
    "node-version: ${{ matrix.node }}",
    "PR_DESCRIPTION: ${{ github.event.pull_request.body }}",
    "PR_AUTHOR: ${{ github.event.pull_request.user.login }}",
    "PR_LABELS: ${{ toJSON(github.event.pull_request.labels.*.name) }}",
    "GH_TOKEN: ${{ github.token }}",
    "PR_NUMBER: ${{ github.event.pull_request.number }}",
    "PR_DESCRIPTION: ${{ github.event.pull_request.body }}",
    "PR_AUTHOR: ${{ github.event.pull_request.user.login }}",
    "PR_LABELS: ${{ toJSON(github.event.pull_request.labels.*.name) }}",
    "if: ${{ always() }}",
    "GH_TOKEN: ${{ github.token }}",
  ]);
});

test("runs on every system and Node version we support, whenever it should", () => {
  expect(check.join("\n")).toContain(`
on:
  pull_request:
    # "edited" and the label events run the linked issue and scope checks again.
    types: [opened, synchronize, reopened, edited, labeled, unlabeled]
  push:
    branches: [main]
`);
  expect(check.join("\n")).toContain(`
      fail-fast: false
      matrix:
        os: [ubuntu-latest, macos-latest, windows-latest]
        node: [22, 24, 26]
    runs-on: \${{ matrix.os }}
`);
});

test("updates are weekly, with Oxlint and TypeScript together", () => {
  const dependabot = readFileSync(join(folder, "../dependabot.yml"), "utf8");

  expect(dependabot.match(/interval: .*/g)).toEqual([
    "interval: weekly",
    "interval: weekly",
  ]);
  expect(dependabot).toContain(`    groups:
      # Oxlint's type aware part is built from one exact TypeScript version, so
      # these move together, major versions included. The first match wins.
      lint-and-types:
        patterns: [oxlint, oxlint-tsgolint, typescript]
`);
});

test("the scope job can read the issue and the pull request", () => {
  const job = check.slice(check.indexOf("  scope:")).join("\n");

  expect(job).toMatch(
    /^ {4}permissions:\n {6}contents: read\n {6}issues: read\n {6}pull-requests: read\n {4}steps:/m,
  );
});

test("the check job waits for every other job", () => {
  const jobs = check
    .slice(check.indexOf("jobs:"))
    .flatMap((line) => /^ {2}([\w-]+):/.exec(line)?.[1] ?? []);
  const others = jobs.filter((job) => job !== "check");

  expect(others.length).toBeGreaterThan(0);
  expect(linesWith("needs:")).toEqual([`needs: [${others.join(", ")}]`]);
});

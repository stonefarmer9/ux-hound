# Implementation plan: Foundations

**Status:** Approved by Georges, 28 December 2026
**Build plan step:** 1
**Decisions:** 0002 to 0004, and 0007

When this is done, nobody can merge code that breaks our standards, whether a person or an agent wrote it.

## How to use this plan

Run `/implement-plan foundations`. It builds the next unfinished issue and opens its pull request, then stops until that is merged. This plan is the approval, so don't ask for a separate plan for each issue.

Facts marked **check** were not proven when this was written. Ask `researcher` first. If one turns out to be wrong, stop and say what you found.

## Before you start

- `node --version` is 22.18 or later, and `pnpm --version` works
- `git config --get core.hooksPath` prints `.githooks`

`pnpm check` doesn't exist until issue 1 is done, so skip it until then.

## Order

| # | Issue | Needs |
|---|---|---|
| 1 | Set up the workspace | |
| 2 | Enforce our code standards locally | 1 |
| 3 | Add CI and contributor docs | 2 |
| 4 | Fail pull requests that go out of scope | 3 |

---

## 1. Set up the workspace

**Files**

```text
package.json             scripts, pinned versions, supported Node versions
pnpm-workspace.yaml
pnpm-lock.yaml
tsconfig.base.json       settings every package shares
tsconfig.json            checks everything
vitest.config.ts
knip.json
.prettierignore
tooling/enable-git-hooks.ts
tooling/workspace.test.ts   proves the settings that would fail silently
packages/core/
  package.json           private, named @ux-hound/core
  tsconfig.json
  src/index.ts
  src/result.ts
  src/result.test.ts
```

**Commands**

| Command | Does |
|---|---|
| `pnpm check` | Everything below, stopping at the first failure |
| `pnpm typecheck` | Types |
| `pnpm lint` | Added in issue 2 |
| `pnpm unused` | Knip |
| `pnpm format:check` | Prettier, changing nothing |
| `pnpm format` | Prettier, fixing files |
| `pnpm test` | Vitest |
| `pnpm test:guards` | `node --test .claude/hooks/guard.test.mjs` |

**TypeScript settings:** `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noImplicitOverride`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `allowImportingTsExtensions`, `noEmit`, `module` and `moduleResolution` set to `nodenext`, and `lib` set to `ES2023` only.

Pure packages also set `types` to an empty list. With no browser or Node types, `fetch`, `process` and `console` don't even compile there. That backs up the lint rules.

**`Result`:** the type in decision 0002, plus two small functions, `ok(value)` and `fail(error)`. Nothing else. No `map`, `unwrap` or `andThen` until two real uses need one.

**How**

- Pin exact versions with `pnpm add --save-exact`. Use the newest TypeScript 7. **Check** that Knip and Prettier work with it, since some tools still expect version 6.
- Pin pnpm with `packageManager`. Set the Node versions in `engines`, and make install fail on others. **Check** the current pnpm setting for that.
- Only install versions that have been public for at least three days, as protection against hijacked packages. **Check** pnpm's setting for it.
- `prepare` runs `enable-git-hooks.ts`, which points Git at `.githooks`. It does nothing, quietly, when there is no Git folder.
- Each package's `exports` lists only `./src/index.ts`, so other packages can't reach inside.

**Traps**

- Agents work in copies of the repo under `.claude/worktrees/`. Every tool must ignore `.claude/worktrees/` and `results/`, or it will check other people's half finished work.
- Vitest must only look in `packages/` and `tooling/`. The guard tests use Node's own test runner and fail under Vitest.
- Prettier leaves Markdown alone. Our docs are laid out by hand.

**Tests:** `ok` and `fail` narrow correctly; `enable-git-hooks` with and without a Git folder. Then, on a fresh clone, `pnpm install` and `pnpm check` pass.

---

## 2. Enforce our code standards locally

**Files**

```text
.oxlintrc.json
tooling/lint.ts          runs both, and says what to do about each problem
tooling/advice.ts        what to do instead, for each rule
tooling/house-rules/
  house-rules.ts         one plain function for each rule, given a syntax tree
  check-files.ts         finds the files and checks each one
tooling/standards.test.ts
```

`pnpm lint` runs Oxlint with type aware rules on, then our own checker. Add it to `pnpm check`. Warnings count as failures.

**Start from** Oxlint's `correctness` and `suspicious` groups. Then add:

| Banned | How |
|---|---|
| `value as Type`, `<Type>value` | `consistent-type-assertions` with `never`. It still allows `as const` |
| `any`, written or leaking in | `no-explicit-any`, and every `no-unsafe-*` rule |
| Non-null `!` | `no-non-null-assertion`, and a **house rule** for `a!: string` |
| `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck` | `ban-ts-comment`, with every one banned even with a description |
| Default exports | `import/no-default-export`. Tool config files are exempt |
| A promise nobody waits for | `no-floating-promises`, with `void` not accepted as waiting |
| `value is Type`, `asserts value is Type` | **House rule** |
| Switching a rule off in a comment | **House rule.** It rejects any `oxlint-disable` or `eslint-disable` comment |
| Unhandled cases in a `switch` | `switch-exhaustiveness-check` |

**In `core`, `rules`, `report` and `vite` only, ban side effects:**

- `Date.now()` and `Math.random()`, with `no-restricted-properties`
- `console`, `process`, `fetch`, `performance`, `crypto`, `globalThis`, and every timer, with `no-restricted-globals`
- Every Node import, with or without `node:`, with `import/no-nodejs-modules`
- `new Date()` with nothing in the brackets, `Date()`, and `import()`, as **house rules**. `Date` and `Math` can't be given another name either, or `const D = Date` would hide a call

**Import boundaries:** a `no-restricted-imports` block for each different row, from the tables in decisions 0002 and 0004. `rules`, `collector`, `tracer`, `report` and `vite` may import the same things, so they share a block, but the tests cover each one. Also ban reaching inside another package, by name or by a relative path such as `../../core/src/`. `consistent-type-imports` stops `import("x").A` in a type from getting past these. Write the blocks now for packages that don't exist yet.

House rules read the syntax tree from `oxc-parser`, the parser Oxlint itself uses. **Check** that it reports comments and type predicates. It doesn't need type information, so keep out any rule that would.

Every message says what to do instead, not only what is wrong: "Don't cast. Parse outside data with Zod, or fix the type." Oxlint only allows custom messages on its `no-restricted-*` rules, and some of its own advice breaks our standards. So `tooling/lint.ts` reads its JSON output, using Zod, and prints our advice instead.

**Tests**

- One for every row and bullet above, checking that the right rule reports it.
- Hold the bad code in strings. Write all the samples to one temporary folder laid out like the repo, with a copy of the real config, and run Oxlint once with JSON output. House rules can be called directly.
- The test for `as const` matters most. **Check** that Oxlint allows it when `consistent-type-assertions` is set to `never`. If it doesn't, move the casting ban into our own checker.
- `as const`, `satisfies`, `new Date(value)` and an allowed import all pass.
- A cast with a comment that tries to switch the rule off is still reported.
- Side effects are allowed in `cli`.

**Traps**

- Type aware rules need a `tsconfig.json` that covers the file, and only run if they are turned on. If they are off, Oxlint still passes. The test for `any` leaking in proves they are running.
- Oxlint and its type aware part are separate packages. Upgrade them together.
- If a rule quietly stops matching, everything still looks green. That is why each test names the rule it expects, and doesn't only check that something failed.

---

## 3. Add CI and contributor docs

**Files:** `.github/workflows/check.yml`, `.github/dependabot.yml`, `tooling/linked-issue.ts` and its test, `CONTRIBUTING.md`, `LICENSE`

**The workflow**

- Runs on pull requests and on `main`.
- `pnpm install --frozen-lockfile`, then `pnpm check`, on Mac, Windows and Linux with Node 22, 24 and 26. One failure doesn't cancel the others.
- A last job called `check` passes only if all the others did. That is the only name the branch rule needs to know, so the matrix can change freely.
- Read only permissions. Every action from outside pinned to a full commit, with its version in a comment.
- A new push cancels the older run of the same pull request.

**Linked issue**

- Fail if the description doesn't have exactly one of `Closes`, `Fixes` or `Resolves` followed by an issue number.
- Run again when the description is edited.
- Leave out pull requests opened by Dependabot, and any with the label `planning`. Only people with write access can add a label, so contributors can't use it to skip the check.
- Pass the description in through an environment variable. Never put it into a command. Strangers write it.

**Dependabot:** weekly, with minor updates grouped. Group Oxlint, its type aware part and TypeScript, so they move together.

**`CONTRIBUTING.md`:** set up in under five minutes; how a change goes from issue to merge; where code belongs; why we never cast and why we return errors, with one short example each; how accuracy works; and that you don't need Claude to contribute.

**Trap:** this is the first time anything runs on Windows. Expect path and line ending problems, and fix the code, not the test.

**When merged, Georges:** adds the `planning` label, and makes the `check` job required:

```bash
gh label create planning --description "Docs and plans with no issue"
gh api repos/stonefarmer9/ux-hound/rulesets --method POST --input - <<'EOF'
{
  "name": "Require checks",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] } },
  "rules": [{
    "type": "required_status_checks",
    "parameters": {
      "strict_required_status_checks_policy": true,
      "required_status_checks": [{ "context": "check" }]
    }
  }]
}
EOF
```

---

## 4. Fail pull requests that go out of scope

**Files:** `tooling/scope/` for the logic and its tests, plus a job in `check.yml` that `check` depends on

**How**

- Read the linked issue. Under "Allowed paths", take only what is in backticks. A path ending in `/` allows everything in that folder. Anything else must match a file exactly.
- Compare with the files the pull request changes. A renamed file counts as both its old and new path.
- Fail with a list of the files outside, and what to do: ask for the issue to be changed, or take them out.
- Fail if the issue has no allowed paths, or the pull request links more than one issue.
- Over 300 changed lines gives a warning, not a failure. Leave out `pnpm-lock.yaml` and `packages/rules/clean-pages/`.
- The same pull requests are exempt as in issue 3.

Reading the issue and the file list happens in one small file. Everything else is plain functions, tested with made up input.

**Tests:** a file inside and outside; a folder and an exact file; `packages/core-extra/` is not inside `packages/core/`; a path with `..`; a rename out of an allowed folder; no allowed paths; two linked issues; text in the issue that looks like a command.

---

## Finished when

- Everything under step 1 in [the build plan](../plan.md) is true
- A pull request with a cast in it was opened on purpose, failed, and was closed
- `CLAUDE.md` lists the commands, and "Current stage" says First sniff is next

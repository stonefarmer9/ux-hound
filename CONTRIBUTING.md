# Contributing to UX Hound

Thanks for helping. This page covers setting up, making a change, and the few rules that might surprise you.

UX Hound is at an early stage. [The build plan](docs/plan.md) says what exists and what comes next.

## Set up

You need [Git](https://git-scm.com), [Node](https://nodejs.org) and [pnpm](https://pnpm.io/installation). Node 22.18 or later, 24 and 26 all work.

```bash
git clone https://github.com/stonefarmer9/ux-hound.git
cd ux-hound
pnpm install
pnpm check
```

If `pnpm check` passes, you're ready. There is nothing to build, because Node runs the TypeScript directly.

`pnpm install` also turns on Git hooks that stop you committing to `main` by accident.

## Make a change

1. **Find or open an issue.** Every change starts from one, so we agree on what is needed before you spend time on it. It lists what counts as done, and which files the change may touch.
2. **Say how you plan to do it** in a comment, and wait for a yes from Georges, who maintains the project. Issues that belong to an approved plan in [docs/implementation-plans/](docs/implementation-plans/) already have one.
3. **Fork the repo and create a branch** named after the issue, such as `12-near-miss-rule`.
4. **Write the change and its tests.** Keep it under about 300 lines. If it needs more, suggest a split.
5. **Run `pnpm check`.** It runs the same checks as CI, apart from the two that need a pull request: its linked issue, and the files it may change. `pnpm format` fixes formatting.
6. **Open a pull request** that starts with `Closes #12`, using your issue's number. Link exactly one issue, or the checks fail. They also fail if you change a file the issue doesn't list under "Allowed paths". If you need another file, ask in the issue.
7. **Georges reviews it** and squash merges it.

If you notice something unrelated, open a new issue instead of fixing it in the same pull request.

Ask in the issue before you add a dependency.

## Where code belongs

The code is split into packages, and each has one job. Each is created when it is first needed, so some don't exist yet.

| Your code... | Package | May import |
|---|---|---|
| Describes data, validates it or works out a score | `core` | Nothing internal |
| Looks at a recording and decides something is a problem | `rules` | `core` |
| Needs the browser | `collector` | `core` |
| Needs the user's source code | `tracer` | `core` |
| Turns findings into something people read | `report` | `core` |
| Runs inside the user's Vite build | `vite` | `core` |
| Reads settings, saves files, prints, or connects the rest | `cli` | All of them |

`core`, `rules`, `report` and `vite` have no side effects: no clock, no randomness, no files, no network. The same input always gives the same output, so a score only changes when the site or a rule does. If one of them needs the time, pass it in.

`pnpm lint` checks all of this and says what to do when something is in the wrong place. The reasons are in [the decisions](docs/decisions/).

## Why we never cast

A cast such as `value as Finding` tells the compiler to trust you, and it stops checking. If you're wrong, the mistake shows up somewhere else, much later.

```ts
// If the file has changed shape, this fails later, far from the cause.
const settings = JSON.parse(text) as Settings;

// This fails here, and says which field is wrong.
const settings = Settings.parse(JSON.parse(text));
```

`Settings` is a [Zod](https://zod.dev) schema. Use one wherever data comes from outside the program. The same goes for `any`, `!`, `@ts-ignore` and custom type guards. `as const` and `satisfies` are fine.

If you think you need a cast, an earlier type is usually wrong. Ask in the issue if you're stuck.

## Why we return errors

A page that won't load isn't a bug in UX Hound. It will happen, and the caller has to deal with it. So functions return failures we expect, and the compiler makes sure nobody forgets them:

```ts
import { fail, ok, type Result } from "@ux-hound/core";

function parseWidth(text: string): Result<number, "not a number"> {
  const widthPx = Number(text);
  return Number.isNaN(widthPx) ? fail("not a number") : ok(widthPx);
}

const width = parseWidth("24");
if (width.ok) {
  // width.value only exists in here
}
```

We only throw when our own code is wrong, so it fails loudly. Never catch an error and carry on without telling anyone.

## How accuracy works

People stop trusting a tool that cries wolf, so accuracy comes first:

- **Check everything, but only claim what we can prove.** Every finding comes with its evidence.
- **Severity and confidence are separate.** Severity is how much an issue hurts people. Confidence is how sure we are that it's real. Only findings with a confidence of 0.8 or more are reported as problems.
- **At least 95 in 100 reported findings must be real.**
- **A rule that gives a false alarm gets more accurate.** We don't drop the rule, and we don't leave the false alarm. The page that caused it becomes a test.
- **If we don't know the cause, we say so.** We never guess.

We measure this against a test shop with planted issues. Its answers are kept private, so please don't write rules to match that shop. Make up your own small examples for tests.

Leave anything UX Hound produces, such as reports and screenshots, in `results/`. Git ignores it.

## You don't need Claude

Much of this project is written with Claude Code, which is why there is a `.claude/` folder and a [CLAUDE.md](CLAUDE.md). You can ignore both. Everything that decides whether a change is good enough is in `pnpm check`, CI and review, and it's the same for everyone.

If you do use an AI tool, you're responsible for what it writes. Read it before you open a pull request.

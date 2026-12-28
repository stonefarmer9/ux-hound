# 0007: Tooling

**Status:** Accepted
**Date:** 28 December 2026

## Context

Decisions 0002 to 0004 ban things that only a tool can catch every time. The tools have to work together on every supported version of Node, on Mac, Windows and Linux, and be ones a new contributor already knows.

## Decision

| Job | Tool |
|---|---|
| Packages | pnpm workspaces |
| Types | TypeScript 7 |
| Lint and import boundaries | Oxlint, with its type aware rules |
| The few bans Oxlint can't express | A small checker of our own, `tooling/house-rules/` |
| Tests | Vitest |
| Formatting | Prettier, with its default settings |
| Unused code and dependencies | Knip |

- **TypeScript 7, so not ESLint.** The usual choice, typescript-eslint, doesn't officially support TypeScript 7 yet. Running versions 6 and 7 side by side works, but then lint and the compiler can disagree about a type. Oxlint's type aware rules are built on TypeScript 7 itself.
- **Our own checker stays tiny.** It reads the syntax tree and covers only what Oxlint has no stable rule for. When Oxlint gains one, delete ours. We don't use Oxlint's JavaScript plugins, because they are still in alpha.
- **Exact versions, no ranges.** Upgrades arrive as their own pull requests.
- **No build step while developing.** Node 22.18 and later run TypeScript files directly, so packages use each other's source. Only the published command is bundled.
- **So only use TypeScript that disappears when compiled.** No enums, namespaces or parameter properties. `erasableSyntaxOnly` enforces it.
- **Import boundaries use Oxlint's `no-restricted-imports`**, set for each package. The table in decision 0002 is small enough.

## Consequences

- **Easier:** clone, install and run, with nothing to build. Tools most contributors know.
- **Harder:** some contributors will know ESLint better, we look after a small checker, and Node 22 must be at least 22.18.
- **Reconsider if:** Oxlint falls behind a TypeScript release by more than a month, or our own checker grows past about 200 lines.

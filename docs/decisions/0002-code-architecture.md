# 0002: Pure core, thin edges and strict types

**Status:** Accepted
**Date:** 28 December 2026
**Changed by:** 0004, which adds the `vite` package

## Context

This is an open source project built largely by agents. Someone new should be able to add a rule without learning the whole codebase, and the standards must hold whoever, or whatever, writes the code.

## Options

- **One package with folders.** Least setup. But nothing stops browser code leaking into rules.
- **Packages with one-way dependencies.** A little more setup. But a package can't import what it doesn't depend on, so boundaries hold without relying on memory.

For failures, we considered throwing everywhere, returning every error as a value, or a split between the two.

## Decision

### Structure

Decision-making is plain functions. Anything that touches the browser, disk or network sits in a thin outer layer.

| Package | Job | May import |
|---|---|---|
| `core` | Types, schemas, scoring | Nothing internal |
| `rules` | One folder per rule | `core` |
| `collector` | Drives the browser | `core` |
| `tracer` | Reads source code | `core` |
| `report` | Shows results | `core` |
| `cli` | Wires everything together | All of them |

- Create a package only when it is first needed.
- Each package has one public entry point. Never import another package's internal files.
- Adding a package, or changing what one may import, needs a new decision.

### Types

A cast means the types are wrong. Fix the types.

| Banned everywhere, including tests | Allowed |
|---|---|
| `value as Type` and `<Type>value` | `as const` |
| `any` | `unknown`, then narrowed |
| Non-null `!` | An explicit check |
| `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck` | `satisfies` |
| Custom type guards: `value is Type`, `asserts value is Type` | Zod, or narrowing the compiler checks itself |

- TypeScript runs in strict mode with `noUncheckedIndexedAccess`.
- Data from outside the program starts as `unknown` and is parsed with Zod once, at the edge. That covers config, files, page data and LLM replies.
- Types for that data are derived from the Zod schema, never written twice.
- Custom type guards are a cast in disguise, because TypeScript trusts them without checking the logic.
- Lint rules can't be switched off with inline comments.

### Errors

- **Expected failures are returned:** a page won't load, config is invalid, source isn't found.
- **Bugs throw:** states that should be impossible, so they fail loudly.

```ts
type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
```

- We write this type ourselves in `core`. No library.
- Library errors are caught where the library is called and turned into a `Result`.
- Errors are never swallowed. One failed page doesn't end the run, but the report says what was missed.

### Style

- Named exports only, except in tool config files that need a default export.
- Tests sit beside the code and check behaviour, not internals.
- No `utils` or `helpers` folders. Name code after what it does.
- No abstraction with only one use.

### Enforcement

1. **Tools block it.** One `pnpm check` command runs types, lint, import boundaries, unused code and tests, locally and in CI.
2. **Skills guide it.** Only for judgement a tool can't make.
3. **Review catches the rest.** `review-pr`, then Georges.

If a standard can be a lint rule, it must be one.

## Consequences

- **Easier:** adding rules, testing without a browser, trusting the types, and reviewing small changes.
- **Harder:** callers must handle every `Result`, and contributors used to throwing or casting will need the reason explained. `CONTRIBUTING.md` should do that.
- **Not up for review:** the ban on casting, including custom type guards. If a library's types are wrong, parse its output with Zod, wrap it, or replace it.
- **Reconsider if:** the package boundaries regularly force one small change to touch several packages.

# 0003: Side effects, rule registration, publishing and platforms

**Status:** Accepted
**Date:** 28 December 2026
**Changed by:** 0004, which allows two public imports

## Context

Decision 0002 set the package boundaries. This settles what each package may do, how rules are added, and how the tool reaches users.

## Decision

### Side effects

A side effect is anything a function does beyond turning its inputs into an output. The tool compares scores over time, so a score may only change because the site or a rule changed, never because of when or where it ran.

| Package | Allowed side effects |
|---|---|
| `core`, `rules`, `report` | None. `report` returns HTML as text and does not save it. |
| `collector` | Driving the browser |
| `tracer` | Reading source files |
| `cli` | Everything else: clock, saving files, printing, environment settings, network |

If a pure function needs a value such as the time, it takes it as an argument:

```ts
function scoreReport(findings: Finding[], createdAt: Date): Report {
  return { score: calculate(findings), createdAt };
}
```

Lint rules block the current time, randomness, `console`, `process`, `fetch`, timers and Node imports in the pure packages.

### Rule registration

`rules` has one explicit list that imports every rule. We don't scan folders. The compiler then checks each rule, and a reader can see them all in one place. Adding a rule costs one extra line.

### Publishing

- One public npm package, the CLI, run with `npx`. The other packages are private and bundled into it, so we can restructure them freely.
- Semantic versioning, a changelog and the MIT licence.
- CI publishes releases, never a laptop.

People can't publish their own rules yet. That would turn our internal types into a public promise, so it needs its own decision.

### Platforms

- Mac, Windows and Linux. CI tests all three.
- Every Node version that is still supported. At the time of writing, that means 22 and later. Within Node 22, it means 22.18 and later (decision 0007).
- ES modules only. People run the tool as a command, so a second build would add work and help nobody.
- Build file paths with `node:path`, never by joining strings with `/`.

## Consequences

- **Easier:** most tests are data in, result out. Internals can change without a breaking release.
- **Harder:** some values are passed through a function or two to reach where they are needed. CI takes longer on three systems.
- **Reconsider if:** people ask to import the engine into their own code, or to publish their own rules.

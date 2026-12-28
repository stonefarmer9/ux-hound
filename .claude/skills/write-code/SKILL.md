---
name: write-code
description: House style for production TypeScript in this repo, covering types, errors, structure and naming. Use whenever writing, changing or refactoring code in packages/.
---

# Write code

Lint and the compiler catch the hard rules. This covers the judgement they can't. The reasons are in `docs/decisions/`. Use `check-architecture` to decide where code belongs.

## Start with the types

Design the data before the functions. Make bad states impossible to write down:

```ts
// Allows nonsense, such as a cause with no file
type Trace = { found: boolean; file?: string; line?: number };

// Doesn't
type Trace =
  | { found: true; file: string; line: number }
  | { found: false; reason: string };
```

## When you want a cast

A cast is always a sign that something earlier is wrong. Find it:

| You want a cast because | Do this |
|---|---|
| Data came from outside | Start with `unknown` and parse it with Zod |
| A value might be missing | Check it, and handle the missing case |
| A library's type is too loose | Parse the output where you call the library |
| A union won't narrow | Add a field that tells the cases apart |
| `filter` keeps the wide type | Let the compiler infer it, or use `flatMap` |
| An object's keys are only `string` | Start from a typed list of keys, or use a `Map` |

If none of these work, stop and ask. Don't look for a way round the lint rule.

## Errors

- Ask whether a user could cause this. If yes, return a `Result`. If it would mean our own code is wrong, throw.
- Give each expected failure its own named type, with the details a person needs to fix it.
- Catch a library's errors where you call it, and nowhere else.
- When one item in a list fails, keep the rest and report what was missed.

## Structure

- Do the thinking in plain functions and the outside work at the edges. If a function does both, split it.
- One job per function. If its name needs "and", it is two functions.
- Return early instead of nesting.
- Write it plainly the first time. Extract something shared only when a second real use exists and both would change for the same reason.
- Keep code that changes together in the same place.

## Naming

- Name things after the problem, not the mechanics: `findNearMisses`, not `processElements`.
- Use the words in the spec: finding, cause, severity, confidence, recording, journey. Don't invent synonyms.
- Put units in names where they matter: `gapPx`, `timeoutMs`.
- No abbreviations a new contributor would have to ask about.

## Comments

Explain why, never what. If a comment says what the code does, rename something. Public functions get one line saying what they are for.

## Before you finish

1. Read the whole diff as if someone else wrote it.
2. Delete anything the issue didn't need.
3. Run `pnpm check` and fix the cause of any failure, not the rule that caught it.

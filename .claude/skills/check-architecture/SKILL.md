---
name: check-architecture
description: Check a plan or a change against our architecture decisions. Use while planning, before opening a pull request, when unsure where code belongs, or when adding a file, package, dependency or import.
---

# Check the architecture

The accepted files in `docs/decisions/` are the rules. This skill is how to apply them. Read them each time, because they change. If this skill disagrees with a decision, the decision wins, so point out the mismatch.

## Where does this code belong?

Take the first answer that fits:

1. Does it describe data, validate it, or work out a score? `core`
2. Does it look at a recording and decide something is a problem? `rules`
3. Does it need the browser? `collector`
4. Does it need the user's source code? `tracer`
5. Does it turn findings into something people read? `report`
6. Does it run inside the user's build? `vite`
7. Does it read settings, save files, print, or connect the others? `cli`

If two fit, the code is doing two jobs. Split it. If none fit, stop and ask.

## Questions to ask of each change

- **Direction:** does every import point the way the decisions allow, through the other package's public entry point?
- **Side effects:** could this function give a different answer tomorrow, or on another machine? If it is in a pure package, pass that value in.
- **Thinking at the edge:** is `cli` or `collector` deciding something? Move the decision to a pure package and leave the edge to carry it out.
- **Types:** can the types describe something impossible? Is outside data parsed once, where it enters?
- **Failure:** is every expected failure returned, and does each one reach the user or the report?
- **Promise:** does this change what people can import, the findings format or the config? Those are public.
- **Weight:** is there a new layer, option or dependency with only one use? Remove it.

## Report

List each problem as `file:line`, the decision it breaks, and where the code should go. If everything fits, say so in one line.

If the change needs a rule to bend, don't bend it. Stop and tell Georges which decision is in the way and why. He may change the decision, which is a separate piece of work.

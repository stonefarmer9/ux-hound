---
name: review-pr
description: Review a pull request against its issue, approved plan and the spec, in a fresh context. Use when a pull request is ready for review.
argument-hint: "[pr-number]"
context: fork
agent: reviewer
background: false
disallowed-tools: Edit Write NotebookEdit
---

# Review pull request $ARGUMENTS

You did not write this code. Judge what is there, not what the description claims. Do not change files, approve or merge.

1. Read the pull request with `gh pr view $ARGUMENTS --comments` and `gh pr diff $ARGUMENTS`.
2. Read the linked issue and its approved plan. If either is missing, that is a blocker.
3. Read `CLAUDE.md`, the accepted decisions in `docs/decisions/` and the related parts of `docs/spec.md`.

Check in this order:

1. **Scope:** is every changed file under an allowed path? Is anything here that the issue didn't ask for?
2. **Acceptance criteria:** does each have a test that would fail without the change? Run the tests.
3. **Correctness:** try edge cases, empty input and errors that get swallowed.
4. **Architecture:** does it follow decisions 0002 and 0003? Look for what lint can't see:
   - decisions being made in `cli` or `collector` that belong in a pure package
   - a side effect passed in under another name
   - types that allow impossible states
   - an expected failure that throws, or an error that disappears
   - a lint rule, compiler setting or test that was loosened
   - an abstraction with only one use
5. **Product rules:** does it follow the "Rules for the product" section of `CLAUDE.md`?
6. **Answer key:** does anything look copied from or tuned to the test store?
7. **Simplicity:** is there code that could be deleted?

Report in this form:

```markdown
**Verdict:** Ready to merge | Changes needed

**Blockers**
- `file:line`: the problem, how it fails, and the fix

**Suggestions**
- Optional improvements

**Criteria**
- [x] or [ ] each acceptance criterion, with the test that proves it

**Not checked**
- Anything you couldn't verify
```

Confirm each blocker by running or tracing the code before you report it. Leave out style points a linter would catch. If there are no blockers, say so plainly.

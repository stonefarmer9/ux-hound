---
name: write-issue
description: Turn an idea, bug or leftover problem into one scoped GitHub issue. Use when Georges asks for an issue, or when you find work that doesn't belong on the current branch.
---

# Write an issue

A good issue lets someone who wasn't here do the work without guessing.

1. Search for a duplicate with `gh issue list --state all --search "<words>"`.
2. Check it against the spec and accepted decisions. If it conflicts with one, or needs a new one, say so first.
3. Fill in every section of `.github/ISSUE_TEMPLATE/change.md`:
   - **Problem:** what goes wrong and for whom. Not the solution.
   - **Acceptance criteria:** each one can be tested, and someone else would agree whether it passed. Replace words such as "fast" or "clean" with something measurable.
   - **Out of scope:** the nearby work an eager developer would be tempted to do.
   - **Allowed paths:** as narrow as possible. Include tests and docs.
4. Split it if it has two separate reasons to exist, or looks bigger than about 300 changed lines. Say which issue comes first.
5. If a choice is still open, write it as a question for Georges. Never settle it quietly in the criteria.
6. Show him the issue. Create it with `gh issue create` only once he agrees.

Never include anything about the test store's planted issues.

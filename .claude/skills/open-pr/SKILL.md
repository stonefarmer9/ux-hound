---
name: open-pr
description: Check a finished branch and open its pull request with evidence. Use when the work on an issue is done and committed.
---

# Open a pull request

Stop at the first step that fails, and fix it or ask.

1. Check that everything is committed and the branch name starts with the issue number.
2. Compare `git diff --stat main...HEAD` with the issue's allowed paths and the approved plan. Anything extra comes out or gets agreed.
3. Run `pnpm check`, then `check-architecture` on the diff.
4. If the branch changes behaviour, run `test-breaker` on the latest commit. Add tests for what it finds, commit, and run `pnpm check` again.
5. Read the whole diff as a stranger would. Remove leftovers, debug code and comments that only made sense while building.
6. Push the branch and open a draft pull request using the template:
   - The title says what changed for the user or contributor, in plain words. It becomes the commit message on `main`.
   - Start with `Closes #<issue>`.
   - Give evidence for each acceptance criterion: the test that proves it, or a screenshot.
   - Include the `test-breaker` result, and anything you know is unfinished or uncertain.
7. Run `/review-pr <number>`. Post its report as a comment, so there is a record.
8. Fix blockers, push, and review again. After three rounds, stop and ask Georges.
9. When there are no blockers and CI passes, mark it ready and tell Georges. He merges.

Never claim something was tested if it wasn't.

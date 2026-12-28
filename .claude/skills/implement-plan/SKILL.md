---
name: implement-plan
description: Build the next unfinished issue from an approved implementation plan in docs/implementation-plans/. Use when Georges says to implement a plan or names one, such as first-sniff.
argument-hint: "[plan-name]"
disable-model-invocation: true
---

# Implement $ARGUMENTS

Build one issue from the plan, open its pull request, and stop.

## Choose the issue

1. Read `docs/implementation-plans/$ARGUMENTS.md`. If it doesn't exist, list the plans that do and stop. If its status isn't "Approved", stop.
2. Read every decision it lists, and `CLAUDE.md`.
3. Check everything under "Before you start". If any of it isn't true, say which and stop.
4. Run `git switch main`, then `git pull --ff-only`, as separate commands. If there are uncommitted changes, stop and ask.
5. Find the plan's issues on GitHub by title with `gh issue list --state all`. If a title is missing or appears twice, stop and ask.
6. If an open pull request already covers one of them, say so and stop. It needs merging first.
7. Take the first open issue whose needs are all closed. If none are left, check "Finished when" and report.

## Build it

8. Say in two or three lines which issue this is and what you will build.
9. Ask `researcher` about anything the plan marks **check**.
10. Create the branch, then work in small commits. Write the tests listed for that issue first.
11. Use `check-architecture`, `write-code` and `write-tests`, and `add-rule` for a rule.
12. Go through the issue's acceptance criteria and the plan's notes one at a time, and confirm each.
13. Use `open-pr`.

## Stop and ask when

- The plan is wrong, unclear, or disagrees with the issue or a decision
- You need a dependency, field or option the plan doesn't mention
- It is heading past about 300 changed lines. Suggest where to split it

You don't need approval for what the plan already says. You do need it to depart from the plan. If Georges agrees a change, update the plan in the same pull request.

## Finish

Say what was built, link the pull request, and give anything uncertain. Name the next issue, but don't start it.

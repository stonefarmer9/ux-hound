# 0001: Record the live site, then judge the recording

**Status:** Accepted
**Date:** 28 December 2026
**Changed by:** 0005, which also lets the collector press the "next" button of a carousel

## Context

The user gives the tool a URL. The tool must judge things a still image can't show, such as scrolling, animation and what happens after a click. Results need to be repeatable, or nobody can tell whether a score changed because of a fix or by chance.

## Options

- **Each rule drives the live page.** A rule can ask for anything it needs. But every rule repeats the scrolling and clicking, one rule can change what the next one sees, and tests need a browser.
- **Record once, then judge.** One pass over the live site, shared by every rule. Rules are fast and testable without a browser. But a rule can only use what was recorded.
- **Watch while the user browses.** Good for spotting issues during normal use. But coverage depends on what the user happens to do, so runs can't be compared.

## Decision

Record once, then judge.

1. **Explore:** the collector opens the URL in a real browser and scrolls, hovers and resizes, plus any journeys the user has defined.
2. **Record:** it saves positions, styles, text, frame timings and what changed after each action.
3. **Judge:** rules read the recording and return findings.

Conditions:

- The recording is plain, versioned data that can be saved to disk. It contains no Playwright objects.
- Rules, scoring and reports never import Playwright. Only the collector does.
- By default, the collector never submits a form, places an order or sends a message. That needs a journey written by the user.

## Consequences

- **Easier:** testing rules, running them in parallel, re-judging a saved recording after a rule changes, and splitting work between agents.
- **Harder:** a rule that needs new data means changing the collector first, as a separate issue.
- **Watch out for:** recordings can contain personal data from the page, so they stay local and out of git.
- **Later:** a browser extension that watches while the user browses can produce the same recording format and reuse every rule. It is not part of v1 or v2.
- **Reconsider if:** several rules need to choose their next action from what they have just seen.

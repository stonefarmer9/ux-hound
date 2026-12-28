---
name: add-rule
description: Add or change a UX detection rule, with its tests, thresholds and docs. Use when an issue asks for a new rule, a threshold change, or a fix for a false positive or missed finding.
---

# Add or change a rule

Requires an approved plan. Follow `write-code` and `write-tests` as well. The rule list is in section 7 of `docs/spec.md` and the rule interface is in section 11.

## Before coding

Write down:

- **The user problem:** what a person struggles with, in one sentence. If you can't, the rule isn't ready.
- **The measurement:** which captured data shows it.
- **The exceptions:** when the same measurement is deliberate, good design.
- **The metric and friction cause** it belongs to.

If the data isn't captured yet, stop. Extending the collector is a separate issue.

## Build it

1. Write failing tests first, using small fixtures you make up:
   - a clear problem that must be reported
   - a clean case that must not be
   - each exception listed above
   - values just either side of the threshold
   - every page in `packages/rules/clean-pages/`, which must give no findings of 0.8 or above
2. Write the rule as a plain function over captured data. No browser calls, network or shared state. The same input must give the same output.
3. Put every threshold in the rule's defaults so config can change it. No unexplained numbers in the logic.
4. Set confidence from how strong the proof is, and note the reasoning in a comment. Printing a finding takes 0.8, which needs either three things that agree or the page's own code stating the intent.
5. Include the measured values as evidence, so a reader can check the finding.
6. Write a fix that says what to change, not only what is wrong.
7. Add the rule to the explicit list in `rules`.
8. In a `README.md` in the rule's folder, document what the rule finds, why it matters, its options and its known blind spots.

## Fixing a false positive

Reproduce it as a failing test first, and add it to `clean-pages` so it can't come back. Prefer a precise exception to a looser threshold, because a looser threshold also hides real issues.

## Don't

- Tune a rule to the test store, or use its pages or class names in fixtures.
- Report one problem several times. Group repeats into a single finding.
- Add a second rule in the same pull request.

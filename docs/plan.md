# Build plan

How UX Hound gets built, in order. [The spec](spec.md) says what it does and [the decisions](decisions/) say how it is structured. If this plan and the spec disagree about order, this plan wins.

## How we slice the work

- Each step works from end to end, and leaves something you can run or show.
- Each step is a GitHub milestone. Its issues are written when the step starts, not before, because each step teaches us something about the next.
- A step is finished when its "Done when" list is true on `main`, not when its code is written.
- Only code and docs are committed. Everything UX Hound produces goes in `results/`, which git ignores, until launch.
- A new idea goes under "Later" unless the current step can't finish without it.

## Overview

| Step | You can then... | Status |
|---|---|---|
| 1. Foundations | Trust the checks | Next |
| 2. First sniff | Give it a URL and get one real finding | |
| 3. Tracing spike | Know whether finding the source file works | |
| 4. Layout and report | Open a report with annotated screenshots | |
| 5. Benchmark | Measure how accurate it is | |
| 6. Motion and feedback | Catch janky scrolling and silent failures | |
| 7. Scores and config | See a friction score and set your own metrics | |
| 8. Full tracing | Get the file, line and a suggested fix | |
| 9. Text and LLM review | Judge the wording | |
| 10. Launch | Run it with `npx`, and show it to everyone | |

UX Hound is announced, and goes in a portfolio, once all ten steps are done. From step 4 it can be shown as work in progress. The code is open source throughout.

## Step 1: Foundations

**Goal:** the standards enforce themselves.

**Issues**

1. Enforce our code standards locally
2. Add CI and contributor docs
3. Fail pull requests that go out of scope

**Done when**

- `pnpm check` rejects everything decisions 0002 to 0004 ban, with a test proving each
- CI runs it on Mac, Windows and Linux, and `main` can't be merged to without it

## Step 2: First sniff

**Goal:** the thinnest version that works from end to end. One page, one rule, plain text output.

**Decide first:** the recording format. It is the most important design left, because every rule reads it. Design it for what steps 4 and 6 need, but only build what this step uses.

**Likely issues**

1. Decide the recording format, as a decision
2. Record one page: element positions, sizes, visibility and text
3. Define the findings format
4. Add the near miss alignment rule
5. Connect them with a command that prints findings

**Done when**

- `ux-hound <url>` prints a correct alignment finding, with its measurements, on a page we made
- The same page gives the same findings ten times in a row
- A page that won't load gives a clear message, not a stack trace

## Step 3: Tracing spike

**Goal:** an answer, not a feature. Can we get from an element on the page to the code that caused the problem?

This is an experiment on its own branch, and its code is not merged. Tracing is the headline feature, so it has no deadline. Instead, stop after each of the three approaches below, write down what was learned, and agree whether to go deeper, move on or finish.

**Try, in this order**

1. A Vite plugin that marks each element with its file and line
2. Chrome's record of which CSS rule won, followed back through source maps
3. Following an event handler to the code that swallows an error

**Done when**

- We know how many of 10 problems it traces to the right file, using a small app written for this and not the test store
- A decision records what works, what doesn't, and what step 8 will build

**Then decide:** if style problems trace reliably, add that part to step 4, so the feature that most sets UX Hound apart is in use early. If they don't, agree what step 8 can honestly promise before going further. Launch depends on it.

## Step 4: Layout and report

**Goal:** something worth looking at.

**Likely issues**

1. Spacing consistency rule
2. Grouping rule
3. Crowding rule
4. Competing actions rule
5. Capture and annotate screenshots
6. Build the HTML report
7. Check phone sizes as well as desktop
8. Trace style problems to their file, if step 3 says so

**Done when**

- One command writes a single HTML file that opens without a server
- Each finding shows an annotated screenshot, its measurements, severity, confidence and a fix
- The report passes the accessibility checks and UX Hound's own rules

## Step 5: Benchmark

**Goal:** know how good it is, and let that steer the rest.

**Likely issues**

1. Score a run against an answer key, printing totals only
2. Record the first result
3. Run it on the [approved real sites](test-sites.md) and sort the findings into real, wrong and arguable

**Done when**

- One command prints found, correct and traced
- The first result is saved in `results/`, however bad
- Results count only the kinds of problem we have rules for, and say how many that is

**Watch out for**

- The answer key stays out of reach of agents, so Georges runs the benchmark himself
- The test store has only 10 planted problems, and only some are covered by this point. One miss moves the score a long way, so always show the counts beside the percentages
- A second test site is needed before step 6 starts. It is made outside this project, its problems are unknown to everyone building UX Hound, and it is a different kind of site, so rules can't lean on the shape of a shop

## Step 6: Motion and feedback

**Goal:** the part few other tools attempt.

**Decide first**

- How to measure smoothness so that results are steady from run to run and machine to machine
- How users describe a journey. Checking what happens after a form is sent means sending one, and by default UX Hound never does

**Likely issues**

1. Record frame timing and movement while scrolling
2. Smoothness rule
3. Motion load rule
4. Reduced motion rule
5. Give motion its own rating, with smoothness and load shown separately
6. Simulated desktop, mid-range phone and low-end phone
7. Run a journey, and record what changes after each action
8. Missing feedback rule

**Done when**

- The report rates motion on each simulated device, clearly labelled as simulated
- Five runs on one machine give the same motion findings, and ratings within 5 points of each other
- A failed action that shows the user nothing is reported
- Nothing is ever submitted unless the user wrote a journey that does it

**Biggest risk:** timing is noisy, and a rating that jumps about destroys trust. If it can't be made steady, report what was seen, such as "38 frames dropped", without a rating.

## Step 7: Scores and config

**Goal:** turn findings into scores people can understand and adjust.

**Likely issues**

1. Score each metric, and leave out what couldn't be measured
2. Cognitive friction score, counting motion only once overall
3. Accessibility and performance metrics
4. Task effort for journeys
5. Config file with weights, thresholds and rules that can be switched off
6. Show scores in the report, with what cost each point

**Done when**

- Every lost point can be followed to a finding
- Running the same version on the same page gives the same scores, apart from timing metrics, which stay within 5 points
- A mistake in the config file gives a message that says how to fix it

## Step 8: Full tracing

**Goal:** the headline feature. Say which line caused the problem and what to change.

**Likely issues**

1. The Vite plugin
2. Trace style problems, if step 4 didn't
3. Trace missing feedback to the handler or hook behind it
4. Trace motion that ignores the reduced motion setting
5. Suggest a patch for the causes we are surest of
6. Fall back to searching the source when there is no plugin

**Done when**

- At least 70% of the issues it finds in both test stores are traced to the right file
- When it isn't sure, it says "Cause not found"
- The plugin changes nothing in a production build, with a test that proves it

## Step 9: Text and LLM review

**Goal:** judge the words as well as the layout.

**Likely issues**

1. Readability rule, which needs no LLM
2. Let users bring their own LLM, including one running on their own machine. Build and test it with Claude first, then prove the interface with a second provider
3. Review jargon, error messages, vague labels and tone
4. Say what will be sent, and to whom, before the first call

**Done when**

- Everything except the LLM review works without a key
- Changing provider is a config change, tested with at least two
- LLM findings are marked, and scores are shown with and without them
- Nothing is sent without `--llm`, with a test that proves it

## Step 10: Launch

**Goal:** ready for strangers, including employers.

- [ ] Published to npm, and works with one `npx` command on a clean Mac, Windows and Linux machine
- [ ] The accuracy targets in the spec are met on both test stores, and published with what it gets wrong
- [ ] At least 9 in 10 of its confident findings on approved real sites are real
- [ ] Tested by hand on at least three open source apps
- [ ] README shows what it does within ten seconds, using a real report or a short recording
- [ ] A write-up of how it works, and how agents were used to build it
- [ ] A contributor can add a rule by following the guide, tested by someone who hasn't seen the code
- [ ] Known limits listed plainly

## Later

Not planned: a local UI, pull request comments, Shopify theme tracing, other frameworks, a browser extension and mobile apps.

## Open questions

1. Which open source apps do we test by hand before launch? Choose at step 8. They need to be React apps built with Vite, so tracing can be tested too.
2. Is `ux-hound` free on npm? The name can change if it isn't. Check before step 10.

# Build plan

How UX Hound gets built, in order. [The spec](spec.md) says what it does and [the decisions](decisions/) say how it is structured. If this plan and the spec disagree about order, this plan wins.

## How we slice the work

- Each step works from end to end, and leaves something you can run or show.
- Its issues and implementation plan are written when the step starts, not before, because each step teaches us something about the next.
- A step is finished when its "Done when" list is true on `main`, not when its code is written.
- Only code and docs are committed. Everything UX Hound produces goes in `results/`, which git ignores, until launch.
- A new idea goes under "Later" unless the current step can't finish without it.

## Overview

| Step | You can then... | Status |
|---|---|---|
| 1. Foundations | Trust the checks | Next |
| 2. First sniff | Give it a URL, and get a real finding and loading times | |
| 3. Tracing spike | Know whether finding the source file works | |
| 4. Layout and report | Open a report with annotated screenshots | |
| 5. Speed and accessibility | Stop running Lighthouse separately for these | |
| 6. Benchmark | Measure how accurate it is | |
| 7. Motion and feedback | Catch janky scrolling and silent failures | |
| 8. Scores and config | See a friction score and set your own metrics | |
| 9. Full tracing | Get the file, line and a suggested fix | |
| 10. Text and LLM review | Judge the wording | |
| 11. Launch | Run it with `npx`, and show it to everyone | |

UX Hound is announced, and goes in a portfolio, once all eleven steps are done. From step 4 it can be shown as work in progress. The code is open source throughout.

## Step 1: Foundations

**Goal:** the standards enforce themselves.

**How:** [the implementation plan](implementation-plans/foundations.md).

**Issues**

1. Set up the workspace
2. Enforce our code standards locally
3. Add CI and contributor docs
4. Fail pull requests that go out of scope

**Done when**

- `pnpm check` rejects everything decisions 0002 to 0004 ban, with a test proving each
- CI runs it on Mac, Windows and Linux, and `main` can't be merged to without it

## Step 2: First sniff

**Goal:** the thinnest version that works from end to end. One page, recorded from the first moment, with one rule, loading times and plain text output.

**How:** [the implementation plan](implementation-plans/first-sniff.md) has the design, the order and the tests.

**Decided:** the recording format in [0005](decisions/0005-recording-format.md), and browsers in [0006](decisions/0006-browsers.md).

**Issues**

1. Define recordings and findings in core
2. Open a page in the user's browser
3. Record what is on the page
4. Record how the page loads
5. Check alignment in columns
6. Add the ux-hound command
7. Check alignment in rows
8. Check icons are lined up
9. Report things that cover the page
10. Step through carousels
11. Support Firefox and Safari's engine

**Done when**

- `ux-hound <url>` prints a correct alignment finding, with its measurements, on a page we made
- It prints first paint, main content paint, blocked time and the slowest requests
- It works with Chrome, Edge, Opera and Brave as installed, and with the engines behind Firefox and Safari
- The same page, browser and size give the same alignment findings ten times in a row
- No clean page produces a finding, and at least 95 in 100 on approved real sites are real
- Problems never stop the run. It carries on, saves everything, and says what it couldn't check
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
- A decision records what works, what doesn't, and what step 9 will build

**Then decide:** if style problems trace reliably, add that part to step 4, so the feature that most sets UX Hound apart is in use early. If they don't, agree what step 9 can honestly promise before going further. Launch depends on it.

## Step 4: Layout and report

**Goal:** something worth looking at.

**Likely issues**

1. Spacing consistency rule
2. Grouping rule
3. Crowding rule
4. Competing actions rule
5. Capture and annotate screenshots
6. Build the HTML report
7. Phone sizes
8. Trace style problems to their file, if step 3 says so

**Done when**

- One command writes a single HTML file that opens without a server
- Each finding shows an annotated screenshot, its measurements, severity, confidence and a fix
- The report passes the accessibility checks and UX Hound's own rules

## Step 5: Speed and accessibility

**Goal:** nobody needs to run Lighthouse as well to learn about speed or accessibility. We say what caused the delay, not only how long it was.

**Likely issues**

1. Find what held up the first paint and the main content
2. Slow and repeated requests
3. Images that are too big, load too late or have no size set
4. Blocked time, and the script behind it
5. Layout shift, and the element that caused it
6. Accessibility checks with axe-core

**Done when**

- Each slow loading finding names the request, image or script responsible
- Times are shown as measured on this machine, with a range from several runs
- The docs explain why the numbers won't match Lighthouse exactly, and what Lighthouse covers that we don't, such as search engine checks

## Step 6: Benchmark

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
- A second test site is needed before step 7 starts. It is made outside this project, its problems are unknown to everyone building UX Hound, and it is a different kind of site, so rules can't lean on the shape of a shop

## Step 7: Motion and feedback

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

## Step 8: Scores and config

**Goal:** turn findings into scores people can understand and adjust.

**Likely issues**

1. Score each metric, and leave out what couldn't be measured
2. Cognitive friction score, counting motion only once overall
3. Accessibility and speed scores
4. Task effort for journeys
5. Config file with weights, thresholds and rules that can be switched off
6. Show scores in the report, with what cost each point

**Done when**

- Every lost point can be followed to a finding
- Running the same version on the same page gives the same scores, apart from timing metrics, which stay within 5 points
- A mistake in the config file gives a message that says how to fix it

## Step 9: Full tracing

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

## Step 10: Text and LLM review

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

## Step 11: Launch

**Goal:** ready for strangers, including employers.

- [ ] Published to npm, and works with one `npx` command on a clean Mac, Windows and Linux machine
- [ ] The accuracy targets in the spec are met on both test stores, and published with what it gets wrong
- [ ] At least 95 in 100 of its confident findings on approved real sites are real
- [ ] Tested by hand on at least three open source apps
- [ ] README shows what it does within ten seconds, using a real report or a short recording
- [ ] A write-up of how it works, and how agents were used to build it
- [ ] A contributor can add a rule by following the guide, tested by someone who hasn't seen the code
- [ ] Known limits listed plainly

## Later

Not planned: a local UI, pull request comments, Shopify theme tracing, other frameworks, a browser extension and mobile apps.

## Open questions

1. Which open source apps do we test by hand before launch? Choose at step 9. They need to be React apps built with Vite, so tracing can be tested too.
2. Is `ux-hound` free on npm? The name can change if it isn't. Check before step 11.

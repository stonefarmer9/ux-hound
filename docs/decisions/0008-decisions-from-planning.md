# 0008: Decisions from planning

**Status:** Accepted
**Date:** 28 December 2026

## Context

Planning the first features settled a lot in one day. Some of it has its own decision or lives in a plan. This records the rest, and says where to find everything. If this page and a linked file disagree, the linked file wins.

## Decision

### TypeScript is the right language

We questioned this before writing any code. The alternatives were Go and Rust.

**Why TypeScript**

- The code that measures a page runs in the browser, and the Vite plugin runs inside Vite. Both have to be JavaScript, so another language would mean two.
- Most of the time goes on waiting for pages to load, so a faster language would gain little.
- The people most likely to add a rule are frontend developers, who already know it.

**What it costs**

- Types disappear when the code runs. The ban on casting, and Zod at every edge, make up for that.
- People need Node installed. Go or Rust could ship as one file.
- Measuring the pixels of icons is heavy work, and a faster language might help there.

A recording is plain data, so slow rules could later be rewritten in another language without touching the rest.

### Accuracy comes first

- Check everything, but only claim what we can prove. A check that gives false alarms gets more accurate. It is never dropped.
- Proof is three things that agree, or the page's own CSS stating what was intended.
- Findings with confidence of 0.8 or more are printed. From 0.5 to 0.8 they are saved as "worth a look". Below that they are dropped.
- At least 95 in 100 printed findings must be real, up from the 90 we first set.
- Pages with nothing wrong are part of the tests, and every false alarm we find is added to them.

### What the tool does

- Finding problems is success. The tool logs everything and carries on, and only fails if it couldn't record the page.
- It covers speed and accessibility, so nobody needs to run Lighthouse separately for those. It doesn't claim to replace the rest of Lighthouse.
- Anything covering something people can use is a finding, including cookie banners, adverts and videos.
- Alignment covers left, centre and right edges, rows, and what is drawn inside icons. Elements don't need the same parent.
- Reading direction is detected for each element. There is no setting, because we measure what is on screen.
- Users bring their own LLM, including a local one. There is no default. We test with Claude first.

### How we work

- A feature gets one detailed plan, agreed before any code. Approving it covers all its issues.
- An agent builds one issue, opens its pull request and stops.
- Only code and docs are committed. Results stay out of Git until launch.
- UX Hound launches when all eleven steps are done. From step 4 it can be shown as work in progress.

### Where the detail is

| Subject | File |
|---|---|
| What a recording holds, and pressing "next" on carousels | [0005](0005-recording-format.md) |
| Which browser runs | [0006](0006-browsers.md) |
| TypeScript 7, Oxlint and the other tools | [0007](0007-tooling.md) |
| Order of the work, and what each step must do | [Build plan](../plan.md) |
| How each feature is built | [Implementation plans](../implementation-plans/) |
| Real sites we may test on, and the rules for them | [Test sites](../test-sites.md) |

## Consequences

- **Easier:** a new contributor or agent can see why things are the way they are, in one place.
- **Harder:** this page covers several subjects. If one of them changes, write a new decision for that subject and note it here, instead of editing this one.
- **Reconsider if:** judging a recording ever takes longer than making it. That is when the choice of language is worth another look.

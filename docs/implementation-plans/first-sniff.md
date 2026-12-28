# Implementation plan: First sniff

**Status:** Approved by Georges, 28 December 2026
**Build plan step:** 2
**Decisions:** 0001 to 0006

When this is done, a developer runs `ux-hound <url>` and reads what is slightly out of line, what is in the way, and what slowed the page down.

## How to use this plan

Run `/implement-plan first-sniff`. It builds the next unfinished issue and opens its pull request, then stops until that is merged.

- This plan is the approval. Don't ask for a separate plan for each issue.
- The issue says what must be true. This plan says how. If they disagree, stop and ask.
- Names and shapes here are the agreed design. Small details, such as private function names, are yours to choose.
- Library facts marked **check** were not proven when this was written. Ask `researcher` first. If one turns out to be wrong, stop and say what you found.

## Accuracy comes first

Check everything, but only claim what we can prove. When a check is prone to false alarms, make it more accurate. Don't drop it, and don't loosen it until it finds nothing.

**What counts as proof**

- **Three things that agree.** Two items out of line could be anyone's choice. Three on the same line show what was intended, and the one that misses is the mistake.
- **Or the page's own code says so.** If the CSS asks for something to be centred and it isn't, that is proof on its own.

**What happens to a finding**

| Confidence | Where it goes |
|---|---|
| 0.8 and above | Printed and saved |
| 0.5 to 0.8 | Saved as "worth a look". The output gives only the number of them |
| Below 0.5 | Dropped |

**How we keep it honest**

- Keep a set of clean pages in `packages/rules/clean-pages/`, saved as recordings of pages we make ourselves. They look like real pages, include deliberate design choices, and must produce **no printed findings**. Every rule runs against all of them in `pnpm check`.
- Cover different kinds of page: an article, a product grid, a form, a dashboard, a right to left page, and one that mixes directions.
- Every false alarm found later becomes a clean page or part of one, so it can never come back.
- If a rule can't tell a mistake from a choice, it says nothing.

## Before you start

`pnpm check` must work, and all four foundations issues must be closed. If not, stop.

## Order

| # | Issue | Package | Needs |
|---|---|---|---|
| 1 | Define recordings and findings in core | `core` | |
| 2 | Open a page in the user's browser | `collector` | 1 |
| 3 | Record what is on the page | `collector` | 2 |
| 4 | Record how the page loads | `collector` | 2 |
| 5 | Check alignment in columns | `rules` | 1 |
| 6 | Add the ux-hound command | `cli` | 3, 4, 5 |
| | **It works from end to end here** | | |
| 7 | Check alignment in rows | `rules` | 6 |
| 8 | Check icons are lined up | `collector`, `rules` | 7 |
| 9 | Report things that cover the page | `rules` | 6 |
| 10 | Step through carousels | `collector`, `rules` | 6 |
| 11 | Support Firefox and Safari's engine | `collector` | 6 |

Issue 5 doesn't need a browser, so it can be built any time after 1.

---

## 1. Define recordings and findings in core

**Files**

```text
packages/core/src/
  recording.ts      schema, types, readRecording
  finding.ts        schema and types
  rule.ts           Rule, RuleReport, runRules
  build-recording.ts   makes valid recordings for tests
  index.ts          the only entry point
```

**Shapes**

`recording.ts` follows decision 0005. `finding.ts`:

```ts
type Finding = {
  ruleId: string;
  title: string;
  explanation: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  confidence: number;
  elements: { elementId: string; selector: string }[]; // at least one
  count: number;
  evidence: { label: string; value: string }[];        // at least one
  fix: string;
};
```

`rule.ts`:

```ts
type Rule = {
  id: string;
  name: string;
  check: (recording: Recording) => Finding[];
};

type RuleReport =
  | { ruleId: string; outcome: 'checked'; findings: Finding[] }
  | { ruleId: string; outcome: 'broke'; message: string };

function runRules(rules: readonly Rule[], recording: Recording): RuleReport[];
```

**How**

- A rule with options is made by a function, such as `columnAlignment({ minOffPx: 1, maxOffPx: 6 })`. That keeps `Rule` free of generics, so a list of different rules needs no casting.
- `runRules` is the one place that catches a thrown error from a rule. A broken rule is a bug, but it must not cost the user the other results. It is reported, not hidden.
- `readRecording(input: unknown): Result<Recording, InvalidRecording>` skips timeline events and views whose kind or reason it doesn't know. A known kind with bad fields is an error that names the field.
- Make `outcome`, `result` and `kind` the field that tells cases apart, using Zod's discriminated unions.
- `buildRecording` takes a few values and fills in the rest. It is exported from `index.ts` for the other packages' tests.

**Tests:** a saved recording reads back the same; each required field missing; confidence of -0.1, 0, 1 and 1.1; a finding with no evidence; an unknown event is skipped; one broken rule among three leaves two reports intact.

---

## 2. Open a page in the user's browser

**Files**

```text
packages/collector/src/
  find-browser.ts     which browser to run
  known-browsers.ts   names, ids and install locations
  screen-size.ts      the size of a maximised window here
  open-page.ts        starts the browser and opens the address
  index.ts
```

**Shape**

```ts
type OpenOptions = {
  url: string;
  browser: 'default' | BrowserName;
  visible: boolean;
  size: 'this-screen' | { widthPx: number; heightPx: number };
};

type OpenFailure =
  | { kind: 'invalid-address'; address: string }
  | { kind: 'unreachable'; address: string; reason: string }
  | { kind: 'error-page'; address: string; status: number }
  | { kind: 'timed-out'; address: string; afterMs: number }
  | { kind: 'no-browser' }
  | { kind: 'browser-failed'; browser: string; reason: string };

function withPage<T>(options: OpenOptions, use: (page: OpenedPage) => Promise<T>): Promise<Result<T, OpenFailure>>;
```

`withPage` always closes the browser, including when `use` throws. Nothing outside the package sees a Playwright object.

**How**

- An address without `http://` or `https://` gets `https://`, except `localhost` and IP addresses, which get `http://`. Reject any other scheme.
- Finding the default browser differs on each system. **Check** whether a small, maintained package does this before writing it.
- Until issue 11, if the default is Firefox or Safari, use any installed browser from the Chrome family and say so.
- Use Playwright's named channels for Chrome and Edge. Start Opera and Brave by their installed path. **Check** that hidden mode works for both.
- Hidden browsers don't know the real screen size, so ask the operating system, then take off the height of a browser's own toolbars. If that fails or there is no screen, use 1280 by 800 and record `fallback`.
- Record the size the page itself reports, not the size we asked for.
- A redirect is not a failure. Record both addresses. The output mentions it if the site or path changed.
- An address that answers with status 400 or above is `error-page`.
- Give up opening after 30 seconds.

**Tests:** each failure, using a small local server; the browser closes after success, failure and a thrown error; a chosen size reaches the page; `find-browser` with made up lists of installed browsers.

**Traps**

- Tests in CI need a browser. Install it in the workflow, and keep tests that need one separate from the fast ones.
- Windows, Mac and Linux keep browsers in different places. Don't guess a path from the platform we happen to be on.

---

## 3. Record what is on the page

**Files**

```text
packages/collector/src/
  settle.ts           waits until the page is ready
  read-elements.ts    runs in the page and returns plain data
  record-view.ts      parses that data into a View
```

**How**

- **Settling:** wait for the load event. Then compare the positions of elements every 100ms, leaving out any with a running animation on themselves or a parent. Ready means no change for 500ms. At 15 seconds, take the view anyway with reason `gave-up-waiting` and a warning.
- **Which elements:** everything inside `body` except `script`, `style`, `template`, `noscript` and the insides of an `svg`. Look inside open shadow roots. Treat an `iframe` as one element.
- **Ids:** keep a `WeakMap` in the page from element to id, so an element has the same id in later views.
- **Selector:** an id if it is unique, then a test id, then the shortest path of tags, classes and positions that matches only this element.
- **`text`:** only text directly inside the element, tidied and cut to 200 characters. Never the value of a field.
- **`contentBox`:** the area covered by the element's own text, measured with a `Range`. For images, videos and fields, the same as `box`. Otherwise the box without its padding.
- **`hasVisibleEdge`:** a border with width and colour, a shadow, or a background that differs from what is behind it.
- **`visible`:** has a size, isn't hidden by CSS, isn't fully transparent, and isn't clipped to nothing.
- **`interactive`:** links with an address, buttons, fields, `summary`, and elements with a matching role that aren't disabled.
- **`coveredBy`:** for visible elements on screen, ask what is on top at the centre and near each corner. If something unrelated is on top at three or more of the five points, name it. A parent, child, its own label, or a part of the same control is related. Custom checkboxes, for example, are often covered by their label on purpose.
- **`textAlign`, `direction` and `centresContent`:** what the browser worked out, not what the CSS says. `start` and `end` become `left` or `right`.
- **`baselinePx`:** where the first line of the element's own text sits.

**Tests:** one small local page for each rule above. The same page gives the same view ten times. A page that never stops moving still finishes, with the warning. A filled in field never appears in the recording.

**Traps**

- Code that runs in the page is sent there as text. It can't use imports or anything outside itself, and some build tools add helpers that break it. Issue 6 runs a full test against the bundled command, which is where this would show.
- What comes back from the page is outside data. Take it as `unknown` and parse it.

---

## 4. Record how the page loads

**Files:** `packages/collector/src/record-loading.ts`, `observe-in-page.ts`

**How**

- Attach everything before opening the address: request listeners on the browser side, and a script that runs before the page's own.
- **Requests:** from Playwright's events. A request still running when we stop is `unfinished`.
- **Paints, layout shift and blocked time:** from `PerformanceObserver` with `buffered` on. First check `supportedEntryTypes`. Anything missing becomes a warning that names it.
- The main content paint can be reported several times. Keep the last one before we press anything.
- `blocked` is each stretch where the page couldn't respond for more than 50ms.
- All times count from the start of navigation. Requests are timed outside the page and paints inside it, so convert both to the same starting point and test that.
- Before saving any address, keep the names in the query and replace each value with `removed`. Drop usernames, passwords and anything after `#`. For `data:` addresses, keep only the type and size.

**Tests:** a request delayed by one second is recorded within 100ms of that; the first request is present; a failed request; a request that never finishes; a secret in an address never reaches the recording; an unsupported measurement gives a warning, not a zero.

**Trap:** TypeScript's browser types don't include every field on these entries. Don't cast. Return plain data and parse it on our side.

---

## 5. Check alignment in columns

**Files**

```text
packages/rules/src/
  alignment/
    visible-edges.ts     what the eye sees of each element
    page-areas.ts        which elements belong together
    find-lines.ts        shared lines, and what misses them
  column-alignment/
    column-alignment.ts
    column-alignment.test.ts
    README.md
  index.ts               the list of every rule
packages/rules/clean-pages/
```

`alignment/` is shared because parts 7 and 8 need the same ideas. Build only what this part uses.

Elements don't have to share a parent. Real pages wrap things in extra containers, and people see the edge, not the markup.

**How it decides**

1. **Collect what the eye sees.** Take visible elements that have their own text, are an image or a control, or have a visible edge. Leave out embedded pages, and text inside a button or field.
2. **Find each element's edges.** Use `box` if it has a visible edge, or `contentBox` if not. Invisible padding is not misalignment.
3. **Decide which edges count.**

   | Element | Lines it can sit on |
   |---|---|
   | Image, control, or anything with a visible edge | Left, centre and right |
   | Text aligned left, or justified | Left |
   | Text aligned right | Right |
   | Centred text | Centre |

   The other side of text is ragged, so it means nothing. Use the alignment the browser worked out, not the CSS keyword. That is what makes right to left pages work with no special case: their text is aligned right, so its right edge is the one checked.
4. **Split the page into areas.** Two elements are only compared if they share the same nearest area: a landmark, a `section`, or a box with a visible edge, such as a card.
5. **Build columns.** In each area, group elements stacked above one another that overlap from side to side, with no more than 96px between one and the next.
6. **Find the lines.** A line is a left, centre or right position shared by at least three elements, to within half a pixel, and by at least half of those in the column that could sit on it.
7. **Judge each element.** If it sits on any line, it is fine. If it misses its nearest line by 1 to 6px, report it, once. Otherwise say nothing.

**Avoiding false alarms**

- An element gets one finding at most, for the line it came closest to.
- When elements are all the same width, their left, centre and right lines say the same thing. Report the side that reading starts from, using `direction`.
- If a column has two lines within 6px of each other, that may be a deliberate small indent. Say nothing about the elements on either.
- Leave out list markers.

**Result**

- Severity is always `low`.
- Confidence is 0.8 with three elements on the line, plus 0.05 for each extra one, up to 0.95. Take off 0.1 if the element has a different parent from every element on the line, and 0.1 if the line is a centre line.
- When the same thing repeats, such as in every card, report it once with a count. Two elements repeat if their selectors match once positions are removed.
- The fix names the edge and both positions: "Move the left edge from 405px to 400px, to match the 4 items around it."

**Tests**

- For left, centre and right: 0.5, 1, 6 and 7px off, and exact
- Two on a line says nothing, and three does
- The same column in one parent and across three
- Padding that is visible, and padding that isn't
- Ragged text that happens to nearly share a right edge says nothing
- A right to left column, and a page with both directions
- An element off the left line but exactly on the right one says nothing
- Two lines 4px apart say nothing
- Two cards that each line up but not with each other
- Twelve cards with the same fault give one finding with a count of 12
- Every clean page

**README blind spots:** text written vertically, elements turned or skewed by CSS, and faults that only appear at other screen sizes.

---

## 6. Add the ux-hound command

**Files**

```text
packages/cli/src/
  main.ts             the only file that reads arguments or exits
  read-options.ts     arguments to options
  format-output.ts    results to text, with no side effects
  save-results.ts     writes the files
  explain-failure.ts  failures to plain words
```

**Options:** `<url>`, `--visible`, `--browser <name>`, `--size 1440x900`, `--help`. Read them with Node's own `parseArgs`.

**Output**

```text
UX Hound sniffed https://example.com
Brave 1.90, hidden, 1512 x 860

Loading, measured once on this machine
  First paint        0.8s
  Main content       2.1s
  Page blocked for   340ms
  Slowest requests
    1.9s  /images/hero.png  2.4 MB
    1.1s  /api/products
    0.6s  /fonts/title.woff2  88 KB

1 finding

  1. Price is 5px out of line with the 4 items around it
     .product__price
     Its left edge is at 405px. The others are at 400px.
     Fix: move the left edge from 405px to 400px.
     Severity low, confidence 0.9

Not checked: anything that only loads when you scroll.
Saved to /Users/you/project/results/ux-hound/example.com/2026-12-28T16-45-10
```

**How**

- Print findings with confidence of 0.8 or more, up to 10 of them: severity first, then confidence. If there are more, say "and 23 more in the saved results".
- Then one line for the less certain ones: "4 more are worth a look, but we are less sure of them." Save them, but don't print them.
- With none, say so and list what was checked.
- **Results** go in `results/ux-hound/<site>/<date and time>/`, as `recording.json` and `findings.json`. On first use, create `results/ux-hound/.gitignore` containing `*`. Never write a `.gitignore` in `results/` itself, because the project may already use that folder for something else.
- Use names that work on Windows. A colon doesn't.
- Make the saved path a clickable link when printing to a terminal, using the full path as its text. When the output is piped, print the plain path with no colour or link codes.
- If saving fails, still print everything and explain why it wasn't saved.
- **Exit codes:** 0 when the page was recorded, whatever was found. 1 when it couldn't be. 2 for a mistake in the options.
- If a rule broke, list it under "Not checked", with a request to report it.
- Each failure gets one sentence on what happened and one on what to try.
- If no browser is found, ask before downloading Chromium, and say how big it is. If nobody can answer, print the command and exit with 1.

**Bundling:** the published command is one file plus its outside dependencies, with our private packages inside it. **Check** esbuild suits this, then add `pnpm build`. The full run below uses the bundled command, not the source.

**Tests:** the output for no findings, one, ten and eleven; confidence of 0.79 and 0.8; a broken rule; each failure; each exit code; piped output has no codes; an existing `results/` folder is left alone; one full run against a local page on all three systems.

---

## 7. Check alignment in rows

**Files:** `packages/rules/src/row-alignment/`, plus what it needs in `alignment/`

Things side by side are meant to have different left edges. What the eye checks is whether they sit level.

**How it decides**

1. Collect elements and areas as in part 5.
2. **Build rows.** In each area, group elements that sit beside one another without overlapping, with no more than 96px between one and the next. Each must share at least half its height with the row, using the shorter of the two.
3. **Decide which lines count.** Tops, middles and bottoms for images, controls and anything with a visible edge. For text, the line its letters sit on, using the first line if there are several, and its middle.
4. **Find lines and judge** as in part 5: at least three elements, at least half the row, and 1 to 6px off. Sitting on any line is fine.

**Pairs, such as an icon beside a label**

A single pair never has three things that agree. But a menu of eight has eight pairs. When the same pair repeats at least three times, compare the pairs: if most sit level and one doesn't, report that one. If all are off by the same amount, that is part 8's job.

**Result:** as in part 5. The fix says how far to move it and which way: "Move the button up 2px."

**Tests:** as in part 5, for tops, middles, bottoms and text; text of different sizes sharing a line; cards of different heights that share a top; a row that wraps onto two lines; one bad pair among eight; a lone pair says nothing; every clean page.

---

## 8. Check icons are lined up

**Files:** `packages/collector/src/read-drawings.ts`, `packages/rules/src/icon-alignment/`

An icon's box is often not where its drawing is. A badly made SVG can have empty space down one side, so the box lines up while the icon doesn't. We have to look at what was drawn.

**Measuring the drawing**

- Take visible SVGs, images, and elements showing an icon font, up to 64px in size, and up to 200 on a page.
- Take a picture of each with animations paused. Work out the background from the pixels around its edge. Everything clearly different from that is the drawing.
- Record where the drawing is, and its centre of weight: the average position of its pixels.
- If the background isn't plain, such as a photo or gradient, record nothing. Don't guess.
- **Check** the simplest dependable way to read pixels from a picture without adding a large dependency.
- Do this after the first view, and never save the pictures.

**What it checks**

1. **An icon in a container**, such as a button. Only when the CSS asks for it to be centred. The drawing should be in the middle of the container.
2. **An icon beside its label.** Only when the CSS asks for their middles to line up, or when the pair repeats at least three times. The drawing's middle should match the middle of the letters.
3. **Icons in a column or row.** Use the drawing's edges in parts 5 and 7, in place of its box.

**When it is off:** by at least 1px and at least 5% of the icon's size, whichever is larger, and by no more than a quarter of its size.

**Avoiding false alarms**

- Some shapes look right when they are not exactly centred. A play triangle is the classic case. If either the drawing's edges **or** its centre of weight is in the middle, it is fine.
- If an icon has a badge, such as a count, leave it out.
- If the same icon is off by the same amount everywhere, report it once and say the icon itself is the likely cause.

**Result:** severity `low`. Confidence is 0.85 when the CSS asked for it, or 0.8 when it comes from repeats. The fix says whether to correct the icon file or its position: "The drawing sits 2px right of centre inside its own SVG. Fix the SVG's `viewBox`."

**Tests:** an SVG with empty space on one side; a well made one; a play triangle centred by weight, and by its edges; an icon font; an image; a photo background, which is not judged; CSS that doesn't ask for centring, which is not judged; a 16px and a 64px icon; every clean page.

---

## 9. Report things that cover the page

**Files:** `packages/rules/src/blocked-content/`

**How it decides**

- Use the first view. Find visible interactive elements with a `coveredBy`, and group them by what covers them. Go up to the outermost pinned or overlapping parent, so one banner is one finding.
- Embedded pages count: an advert or video player over a button is a finding.
- **Severity:** `medium` if it covers anything interactive, `high` if it covers more than half the screen or every interactive element outside itself.
- **Confidence:** 0.9 if it is pinned, 0.8 if not.
- Call it a cookie banner if its text mentions cookies or consent. Otherwise a chat widget, advert or video if the evidence is clear, or "something".
- Evidence lists how many elements are covered, up to five of them, and how much of the screen it takes.
- For a cookie banner, the fix is to move or shrink it so the page stays usable, keeping every choice it offers. Never suggest removing it.

**Tests:** a banner over a button; a banner covering only empty space, which is not a finding; a full screen dialog; an embedded advert over a link; a banner with several nested parts reported once; a header that covers nothing at the top of the page; a custom checkbox covered by its own label; every clean page.

---

## 10. Step through carousels

**Files:** `packages/collector/src/step-through-carousels.ts`, `packages/rules/src/slow-carousel/`

**Finding one.** Both must be true:

- A visible `button` named next, next slide, next image or similar, or showing only an arrow, that is not in a form
- It belongs to something marked as a carousel, or to a container with several slides where some are out of view

Never press a link, a submit button, or anything inside a consent banner. If in doubt, leave it alone.

**How**

- Do this last, after loading has been recorded and the first view taken.
- Up to three carousels, three presses each. Wait up to 5 seconds after each press.
- Record each press as an `action` event: when something first changed, and when it settled. Take one view after each carousel, not each press.
- Requests it causes go on the timeline as usual, so a rule can name a slow image.
- If the page starts to go somewhere else, block it, stop with that carousel, and record `stopped`.
- `--no-clicks` turns this off.

**The rule, `speed/slow-carousel`**

- Report a press where nothing changed for 200ms, or that took over 1 second to settle.
- Name the image or request that finished last, if one did.
- A button that does nothing three times is also a finding.
- Severity `medium` over 1 second, otherwise `low`. Confidence 0.9 for a slow slide, and 0.8 for a button that does nothing.

**Tests:** a quick carousel; one with an image delayed by 2 seconds; a dead button; a "next" link to another page, which is never pressed; a "next" button in a form, which is never pressed; a carousel that moves by itself; every clean page.

---

## 11. Support Firefox and Safari's engine

**How**

- Follow the table in decision 0006, and replace the temporary fallback from issue 2.
- If the engine isn't installed, ask before downloading it and give its size.
- Everything engine specific stays in `collector`. Rules must not know which browser ran.
- Name the stand in: "Safari's engine (WebKit), not Safari itself".

**Tests:** run the collector's tests against all three engines in CI. Alignment findings on our local pages match across engines, or the difference is explained in the test. A missing measurement says "Not measured in this browser".

---

## Finished when

Everything under step 2 in [the build plan](../plan.md) is true, and:

- No clean page produces a printed finding
- At least 95 in 100 printed findings on the approved real sites are real, judged by `false-positive-hunter` and checked by Georges. If not, improve the rules before moving on
- Georges has run it on his own machine with Brave and with Opera
- It has been run once on each [approved real site](../test-sites.md), and anything surprising has an issue that doesn't name the site

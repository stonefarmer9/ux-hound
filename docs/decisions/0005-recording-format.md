# 0005: Recording format

**Status:** Accepted
**Date:** 28 December 2026

## Context

Decision 0001 says we record a live page once, and every rule judges that recording. This decides what a recording holds.

It has to serve layout rules now, and loading, motion, feedback and text later, without a breaking change each time. It must also start before the page does, because slow requests and late images are over by the time a page looks finished.

## Options

- **One picture of the finished page.** Simple. But it misses loading, motion and anything that happens after a click.
- **Everything the browser can tell us.** Nothing is missed. But files are huge, hard to test with, and full of personal data.
- **A timeline of events, plus views of the page at chosen moments.** Covers both, and grows by adding new kinds of event. But rules sometimes have to join the two.

## Decision

A recording is **a timeline and a set of views**.

- **The timeline** says when things happened, in milliseconds from the moment we asked for the address: requests, paints, layout shifts and blocked time. Later it gains movement, scrolling and actions.
- **A view** is the page at one moment: every element, where it is and what it says. The first view is taken when the page settles. Later there will be views after scrolling and after each action.

This sketch shows the shape. In code, types come from Zod schemas.

```ts
type Recording = {
  schemaVersion: 1;
  startedAt: string;
  page: { requestedUrl: string; finalUrl: string };
  screen: {
    widthPx: number;
    heightPx: number;
    pixelRatio: number;
    source: 'this-machine' | 'chosen' | 'fallback';
  };
  browser: { name: string; version: string; engine: 'chromium' | 'firefox' | 'webkit'; visible: boolean };
  timeline: TimelineEvent[];
  views: View[];
  warnings: Warning[];
};

type TimelineEvent =
  | { kind: 'request'; atMs: number; url: string; type: RequestType; outcome: RequestOutcome }
  | { kind: 'first-paint'; atMs: number }
  | { kind: 'main-content-paint'; atMs: number; elementId: string | null }
  | { kind: 'layout-shift'; atMs: number; amount: number }
  | { kind: 'blocked'; atMs: number; durationMs: number }
  | { kind: 'action'; atMs: number; action: 'next-slide'; elementId: string; outcome: ActionOutcome };

type ActionOutcome =
  | { result: 'changed'; firstChangeMs: number; settledMs: number }
  | { result: 'nothing-changed' }
  | { result: 'stopped'; reason: string };

type RequestOutcome =
  | { result: 'finished'; status: number; durationMs: number; sizeBytes: number }
  | { result: 'failed'; reason: string }
  | { result: 'unfinished' };

type View = {
  atMs: number;
  reason: 'settled' | 'gave-up-waiting' | 'after-action';
  elements: PageElement[];
};

type PageElement = {
  id: string;
  parentId: string | null;
  selector: string;
  tag: string;
  role: string | null;
  text: string;
  box: { leftPx: number; topPx: number; widthPx: number; heightPx: number };
  contentBox: { leftPx: number; topPx: number; widthPx: number; heightPx: number };
  hasVisibleEdge: boolean;
  baselinePx: number | null;
  textAlign: 'left' | 'right' | 'centre' | 'justify';
  direction: 'left-to-right' | 'right-to-left';
  centresContent: { across: boolean; down: boolean };
  drawing: Drawing | null;
  pinned: boolean;
  visible: boolean;
  interactive: boolean;
  coveredBy: string | null;
};

// What was drawn inside an icon, which is often not the same as its box.
type Drawing = {
  box: { leftPx: number; topPx: number; widthPx: number; heightPx: number };
  centreOfWeight: { leftPx: number; topPx: number };
};
```

### Starting

Recording starts before the browser goes to the address, so nothing is missed.

### Settling

A page has settled when it has loaded and nothing has moved for half a second, ignoring anything with a running animation. After 15 seconds we take the view anyway and add a warning. The timeline runs the whole time.

### Screen size

- By default, use the size a maximised browser window would have on the screen UX Hound runs on, even when the browser is hidden.
- A user can choose another size.
- With no screen, such as in CI, fall back to 1280 by 800.
- The size is always recorded and shown. Runs at different sizes are never compared, because a page can lay itself out differently at each one.

### Elements

- A flat list with parent ids, not nested. It is easier to search, test and validate.
- Positions are measured from the top left of the whole page, in CSS pixels.
- Hidden elements are included and marked, so rules can choose.
- `box` is the whole element. `contentBox` is the text or image inside it, without padding. `hasVisibleEdge` says whether a background, border or shadow lets people see the edge of the box. Together they tell a rule what the eye actually lines up.
- `direction` comes from the browser for each element, so one page can mix both. There is no setting for it.
- `pinned` means it stays put while the page scrolls.
- `coveredBy` names the element on top, such as a cookie banner.
- Embedded pages, such as adverts and videos, are recorded as one element. We record where they are and what they cover, but never look inside.
- An element keeps the same id in every view, so views can be compared.

### Actions

The collector may press the "next" button of a carousel, up to three times. It is the only thing it presses without a journey. It never presses a link, anything in a form, or a consent banner.

### Privacy

- Never record what is typed in a field, cookies, request headers or response bodies.
- Remove values from the query part of every address, because they can hold tokens and names. Keep the names of the parameters.
- Page text is recorded, and may contain personal data on a signed in page. Recordings stay in `results/`.

### Growing

- A new kind of event or view reason is a compatible change. Code reading a recording must ignore kinds it doesn't know.
- Changing or removing a field is a breaking change, and raises `schemaVersion`.
- Add a field only when a rule in the current step needs it.

## Consequences

- **Easier:** one recording serves every kind of rule, and tests can use small hand written recordings.
- **Harder:** default results depend on the user's screen and machine, so two people can see different findings on the same page. Showing the size makes that visible, and choosing a size makes runs repeatable.
- **Reconsider if:** recordings of ordinary pages pass 20 MB, or rules spend more effort joining the timeline to views than judging.

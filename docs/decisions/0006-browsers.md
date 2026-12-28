# 0006: Which browser we use

**Status:** Accepted
**Date:** 28 December 2026

## Context

People want UX Hound to show what they see, in the browser they use. But Safari and Firefox can't be driven the way Chrome can. Playwright, which we use to drive browsers, works with its own builds of the Firefox and Safari engines, not the copies people have installed.

Browsers also measure different things. All of them report first paint and main content paint in recent versions. As far as we know, only Chrome's family reports layout shift and blocked time.

## Options

- **Always use one bundled browser.** The same results for everyone. But it is a large download, and not the browser people use.
- **Use the default browser and fail if we can't drive it.** Simple. But it shuts out most people with a Mac.
- **Use the default browser where we can, and the closest engine where we can't.** Closest to what people asked for. But there are more cases to test, and we must be honest about which one ran.

## Decision

Start with the user's default browser:

| Default browser | What we run |
|---|---|
| Chrome, Edge, Opera, Brave | That browser, as installed |
| Firefox | Playwright's Firefox build |
| Safari | Playwright's WebKit build, which shares Safari's engine |
| Anything else, or none | An installed browser from the first row, or offer to download Chromium |

- `--browser <name>` overrides it.
- It runs hidden. `--visible` shows it.
- It always uses a new, empty profile: no logins, cookies or extensions.
- Never download anything without asking. When nobody is there to ask, such as in CI, print the command to run and stop.
- The output always names what ran, and says so when it is a stand in: "Safari's engine (WebKit), not Safari itself".
- When a browser can't measure something, say "Not measured in this browser". Never show a zero.
- Results from different browsers are never compared.

## Consequences

- **Easier:** no download for most people, and real differences between browsers show up.
- **Harder:** Opera and Brave work because they share Chrome's engine, but Playwright doesn't promise to support them. Brave also blocks adverts and trackers, so its pages can load faster and look different. The output says so.
- **Reconsider if:** Opera or Brave break often enough to cost more than they are worth.

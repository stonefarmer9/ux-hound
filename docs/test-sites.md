# Approved real sites

The only real websites UX Hound may be run against during development. Only Georges adds one.

| Site | Why it is useful |
|---|---|
| https://www.gov.uk | Plain, consistent and carefully tested. Most findings here are probably wrong |
| https://www.bbc.co.uk/news | Dense, but well organised |
| https://www.theguardian.com | Dense, with adverts and strong visual styling |
| https://www.warhammer.com | A shop with heavy imagery |
| https://www.disturbia.co.uk | A fashion shop with a strong style of its own |

## Rules

- Load public pages only. Never sign in, submit a form, add to a basket or run a journey.
- One run per site at a time, and no more than a few pages. Never run them in CI.
- If a site blocks automated browsers or shows a check for bots, stop. Don't try to get past it.
- Before the first run on a site, check that its terms and `robots.txt` allow it. If they don't, remove it from this list.
- Keep everything a run produces in `results/`, which git ignores. Recordings, screenshots and findings are never committed.
- Never publish findings about a named site, including in issues, pull requests and commit messages. Describe an example by its pattern: "a shop with overlapping banners". These sites are here to test us, not to be criticised.

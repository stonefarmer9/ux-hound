# 0004: Vite plugin and public imports

**Status:** Accepted
**Date:** 28 December 2026
**Changes:** adds a package to decision 0002, and corrects decision 0003, which assumed nobody would import from UX Hound

## Context

To name the file and line behind an issue, the tracer has to know which source code produced an element on the page. The browser doesn't know that. React used to record it, but React 19 removed that information.

Users also need a typed config file, which means importing something from our package.

## Options

- **Search the source for matching text and class names.** No setup. But it is often ambiguous, and fails on repeated or generated content.
- **Read React's internals.** No setup. But they are private and change between versions.
- **A build plugin that marks each element with its file and line.** Exact, and independent of React's internals. But it needs one line of setup, and only covers the build tools we support.

## Decision

### The plugin

- Add a `vite` package. In development, it marks each element with the file and line that produced it.
- It never changes a production build.
- It may import `core` only, which holds the name of the marker that the plugin writes and the tracer reads.
- It has no side effects of its own. Vite gives it each file's code and it returns the new code.
- It is optional. Without it, the tracer searches for matching text and reports lower confidence.
- v1 supports Vite only.

### What people may import

UX Hound stays one npm package. It offers exactly two imports:

| Import | Purpose |
|---|---|
| `ux-hound` | `defineConfig`, for a typed config file |
| `ux-hound/vite` | The Vite plugin |

Everything else is private and can change at any time. Adding a third import needs a new decision.

## Consequences

- **Easier:** exact tracing, a typed config, and freedom to restructure everything else.
- **Harder:** both imports are a public promise, so breaking either means a major version. We also have to keep up with new Vite versions.
- **Reconsider if:** the tracing spike can't trace at least 7 of 10 issues to the right file with the plugin, or users ask for another build tool such as Next.js.

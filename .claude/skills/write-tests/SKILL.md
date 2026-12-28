---
name: write-tests
description: How to write tests in this repo, covering what to test, fixtures, fakes and proving a test works. Use when adding or changing tests, or fixing a bug.
---

# Write tests

A test is worth having if it fails when behaviour breaks and stays green when only the code's shape changes.

## What to test

- Each acceptance criterion on the issue, at least once.
- Behaviour through the package's public functions. Never export something only to test it.
- Every failure a function can return, not only the success.
- Edges: empty input, one item, and values either side of a threshold.
- Every bug fix starts with a test that reproduces the bug.

Don't test the compiler, Zod, Playwright or React.

## How to write one

```ts
test('reports an edge that is slightly out of line', () => {
  const recording = buildRecording({ elements: [box({ left: 100 }), box({ left: 105 })] });

  const findings = nearMissAlignment.check(recording, nearMissAlignment.defaults);

  expect(findings).toHaveLength(1);
});
```

- The name says what a user would notice, not which function runs.
- Set up, act, check. One behaviour per test.
- Show the values that matter in the test itself. Let builders fill in the rest.
- Builders return complete, valid data. Never cast a partial object into shape. If a builder is painful to write, the type is probably too big.
- Check exact values, not only that something is defined.

## Fakes

- Pure packages need none. Pass data in.
- For the browser, disk or clock, pass in a small fake that meets the same type. Don't mock modules.
- `collector` tests use a real browser on small local pages. Never use the public internet.
- Wait for a condition, never for a fixed time.

## Fixtures

Make up your own. Never copy pages, selectors or components from `hollowmere-store`.

## Prove it works

See every new test fail for the right reason before you make it pass. If the code already exists, break it on purpose, watch the test fail, then put it back.

Never weaken, skip or delete a failing test to get a change through. If the test itself is wrong, say so in the pull request.

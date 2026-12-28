---
name: run-benchmark
description: Score the tool against the hollowmere-store test shop and compare with the last recorded result. Use when Georges asks for accuracy results or before a release.
disable-model-invocation: true
---

# Run the benchmark

Measures the targets in section 14 of `docs/spec.md`: found 80%, correct 90%, traced 70%.

**The scorer reads the answer key. You don't.** Never look for it, and never infer its contents from the scorer's code or errors.

1. Check that `CLAUDE.md` lists a benchmark command. If it doesn't, the scorer hasn't been built: say so and stop. Don't improvise one or score by hand.
2. Check the working tree is clean and note the commit.
3. Ask Georges to run the command in his own terminal and paste the output, because you are blocked from the answer key it reads. The output must be totals only: found, correct and traced. If it shows individual answers, stop and report that as a bug.
4. Compare with the latest entry in `results/benchmarks.md`. Create the file if this is the first run.
5. Add an entry with the date, commit, three scores and one line on what changed.
6. Report the scores against target and against last time. If anything dropped, say so first.

Git ignores `results/`. Never commit the scores or repeat them in an issue or pull request.

If a score is poor, don't hunt for the missed issues in the store. Suggest which kind of rule to test more widely with new fixtures. Never change a rule and the benchmark in the same pull request.

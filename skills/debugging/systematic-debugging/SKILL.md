---
name: systematic-debugging
description: >
  Find the root cause of a bug through four phases (reproduce, trace, fix at the root,
  verify) instead of guessing. Use when something is broken, a test fails, behavior is
  unexpected, or the person says "debug this", "why is this failing", "it does not work".
  Do not patch symptoms before the root cause is named.
version: 2.0.0
trigger-phrases:
  - "debug this"
  - "why is this failing"
  - "it does not work"
  - "investigate the error"
tags: [debugging, root-cause, quality]
last_reviewed: 2026-12-07
origin: sieve
---

# Systematic debugging

Fix the cause, not the symptom. A guess explains the symptom you noticed; a root cause
explains every symptom.

## When to use

Any time something is broken or surprising, before writing a fix.

Not for: a failing CI check whose cause is already obvious from the log (use ci-fix-loop,
which calls back here when it is not).

## Procedure

1. **Reproduce.** Get a reliable, minimal reproduction you can run on demand. Shrink it until
   removing anything else makes the bug disappear. Write it down as a command or a test.
2. **Gather facts.** Read the full error and stack trace. Print or log the actual values at
   the failure point. Check what changed recently: `git log -p -- <file>`, dependency bumps,
   config, environment.
3. **Trace backward.** Ask what must be true for this failure to happen, then find where that
   became true. Form one hypothesis at a time and test it with an experiment whose result
   could prove it wrong.
4. **Name the root cause** in one sentence that explains every symptom. If you cannot, go
   back to step 2.
5. **Fix at the root**, in the place that is actually wrong, not where the symptom surfaced.
   Where cheap, make the failure impossible to reintroduce silently (a type, an assertion, a
   validation).
6. **Verify.** The reproduction from step 1 becomes a test; it fails before the fix and
   passes after. Run the full suite to check nothing nearby broke.

## Exit criteria

- The root cause is written in one sentence and explains every observed symptom.
- A regression test exists that failed before the fix and passes after.
- The full suite passes.

## Red flags

- Changing code "to see if it helps": that is guessing. Form a hypothesis first.
- Adding a retry, a sleep or a try/catch that swallows the error: that hides the cause.
- Three hypotheses in a row failed: step back and re-check your assumptions about the inputs
  and the environment, not the code.
- "It works on my machine": the environment is part of the bug. Diff the environments.
- Two different root causes found: fix and verify each separately.

## Forbidden actions

- Shipping a fix before the root cause is named.
- Fixed delays (`sleep 5`) to paper over timing; wait for the real condition instead.
- Deleting or skipping the failing test.

## Used by

builder.

---
name: test-driven-development
description: >
  Enforce red, green, refactor on every implementation task: write a failing test, watch
  it fail for the right reason, write the minimum code to pass, watch it pass, commit.
  Use during any coding work. This is a guardrail; it is active by default and skipping
  it requires explicit approval from the person.
version: 2.0.0
trigger-phrases:
  - "implement"
  - "write code"
  - "build the feature"
  - "fix the bug"
tags: [testing, guardrail, quality]
last_reviewed: 2026-12-07
origin: sieve
---

# Test-driven development

Write the test before the code. A test you never saw fail proves nothing; a test written
after the code tends to test what the code does, not what it should do.

## When to use

Every change to behavior: features, bug fixes, refactors that could change output.

Not for: pure documentation, or config with no testable effect (say so in the commit).

## Procedure

1. Pick the next smallest behavior from the task. One behavior per cycle.
2. **Red.** Write one test for it using the project's existing test runner and patterns.
   Run it. Read the failure. It must fail because the behavior is missing, not because of a
   typo, an import error or a missing fixture. Fix the test until it fails for the right
   reason.
3. **Green.** Write the minimum code that makes it pass. Run the single test, then the
   whole suite.
4. **Refactor.** Clean up names and duplication while everything stays green. Run the suite
   again.
5. **Commit** the slice with a message that says what behavior now exists.
6. Repeat from step 1 until the task's check (from the plan) passes.

For a bug: the red test is the bug's reproduction. It must fail on the current code first.

## Exit criteria

- Every new behavior has a test that you watched fail, then pass.
- The full suite passes, and you read its output.
- Each green slice is committed.

## Red flags

- "I'll write the tests after": that is a bypass; stop and ask.
- A new test passes on the first run: it is probably not testing the new behavior. Break the
  code on purpose and confirm the test catches it.
- "The test is flaky, I'll skip it": flakiness is a bug. Use systematic-debugging.
- You changed an existing test's expected value to make it pass: only valid if the plan
  changed the behavior. Say so explicitly.
- Mocking the thing under test: you are testing the mock.

## Forbidden actions

- Writing implementation code for a behavior that has no failing test yet.
- Deleting, skipping or weakening a test to get to green.
- Committing with a red suite.

## Required from the person

- Approval to bypass, if TDD truly does not fit. Cite the reason, get a clear yes, and log it
  in `HISTORY.jsonl` (in a run, the ledger records it).

## Used by

builder.

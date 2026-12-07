---
name: ci-fix-loop
description: >
  Get a failing CI check, lint or type check back to green on your own branch with a
  bounded loop: read the real failure, fix it, re-run, at most three attempts, never by
  weakening a test. Use when a pushed branch's checks fail, when the person says "CI is
  red", "fix the build", or "checks are failing".
version: 1.0.0
trigger-phrases:
  - "CI is red"
  - "fix the build"
  - "checks are failing"
  - "lint is failing"
tags: [debugging, devops, ci]
last_reviewed: 2026-12-07
origin: sieve (bounded loop informed by Devin Review auto-fix)
---

# CI fix loop

CI is the shared definition of "works". Make it pass by fixing the code, inside a fixed
budget, and stop for a person when the budget runs out.

## When to use

A check on your own branch failed: tests, lint, type check, build, security scan.

Not for: someone else's branch, the default branch, or a failure whose cause you cannot see
in the log (switch to systematic-debugging).

## Procedure

1. Identify the failing check and its log. With GitHub: `gh pr checks` then
   `gh run view <run-id> --log-failed`. Otherwise open the CI page or run the same command
   locally.
2. Find the first real error in the log (not the last line; later errors often cascade).
   Copy the exact message.
3. Reproduce locally with the same command CI runs (read it from the workflow file, for
   example `.github/workflows/*.yml`). Same Node or Python version if it matters.
4. Classify: your code is wrong, the test is right; the environment differs (versions, env
   vars, OS paths); or the check itself is broken. Only the first is yours to fix in code.
5. Fix the cause with the smallest change. If it needs a new test, follow
   test-driven-development.
6. Run the failing check locally, then the full suite. Commit with a message naming the check.
7. Push and watch the run (`gh run watch`). Read the result.
8. Count attempts. After three failed attempts on the same check, stop: report the error, what
   you tried, and your best hypothesis, and ask the person.

## Exit criteria

- The previously failing check passes on CI for the pushed commit, and you read its status.
- No test, rule or check was disabled, skipped or loosened.

## Red flags

- Adding `skip`, `xfail`, `// eslint-disable`, `@ts-ignore`, `|| true`, or lowering a
  coverage threshold: that is hiding the failure.
- "It passes locally": the environment differs; find how.
- Re-running CI unchanged hoping it goes green: allowed once for a known-flaky
  infrastructure error, and say so; never twice.
- The fix touches files outside the task's scope.

## Forbidden actions

- Editing CI workflow files or branch protections to make a check pass, unless the task is
  explicitly about CI config and the person approved it.
- Force-pushing, or pushing to the default branch.
- More than three fix attempts on the same check without the person.

## Required from the person

- A decision when the loop stops, or when the check itself looks wrong.

## Used by

builder.

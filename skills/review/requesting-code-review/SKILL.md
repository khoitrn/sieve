---
name: requesting-code-review
description: >
  Review completed work against the plan between tasks and report findings by severity,
  each with evidence and a state. Use after finishing a task and before starting the
  next. Critical findings block progress. This is a guardrail; it is active by default
  and skipping it requires explicit approval from the person.
version: 2.0.0
trigger-phrases:
  - "review this"
  - "task complete"
  - "before the next task"
  - "check this against the plan"
tags: [review, guardrail, quality]
last_reviewed: 2026-12-07
origin: sieve (finding states informed by Devin Review)
---

# Requesting code review

Check the work against what was promised before building on it. The reviewer's question is
"does this do what the plan said, correctly", not "do I like it".

## When to use

Between tasks, after each one, not only at the end. In a Sieve run the verifier does this in
a fresh context against SPEC.md.

## Procedure

1. Get the scope: the task text from the plan and the diff (`git diff <base>...HEAD` or the
   commit list for the task). Review only that scope.
2. **Spec pass.** For each promise in the task, find the code that keeps it and the test that
   proves it. Missing promise, extra unrequested behavior, and untested behavior are findings.
3. **Correctness pass.** Read the diff for real defects: wrong conditions, unhandled errors,
   off-by-one, races, injection, secrets in code, broken callers of changed functions (grep
   for them).
4. Run the tests yourself. Do not trust the builder's report.
5. Write each finding with: severity, file and line, what is wrong, the evidence (a failing
   command, a quoted line, a concrete input that breaks it), and a suggested fix.
6. Give each finding a state: **open** (needs a fix), **fixing**, **fixed** (re-checked by
   you), or **invalid** (not a real problem; say why).
7. Severity:
   - **Critical**: wrong behavior, data loss, security hole, broken build. Blocks the next task.
   - **Major**: real defect in a less central path, or a missing test for promised behavior.
   - **Minor**: clarity, naming, small cleanups. Never blocks.
8. Re-review fixes for critical and major findings and move them to fixed or keep them open.
9. Log the outcome in one line: `HISTORY.jsonl` (in a run, the verifier's report).

## Exit criteria

- Every promise in the task is matched to code and a test, or reported missing.
- No open critical findings.
- Every finding has evidence and a state.

## Red flags

- "Looks good to me" with no findings and no list of what you checked.
- A finding you cannot back with a line, a command or a concrete input: it is a hunch;
  investigate or drop it.
- Style preferences reported as major.
- Reviewing the whole repo instead of the task's diff.

## Forbidden actions

- Fixing the code yourself while acting as reviewer (report it; the builder fixes it).
- Starting the next task with an open critical finding.
- Marking a finding fixed without re-running the evidence.

## Required from the person

- Approval to skip review. Cite why, get a clear yes, log it.

## Used by

verifier, builder (self-check before handing off).

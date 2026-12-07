---
name: verification-before-completion
description: >
  Verify work with evidence before declaring anything done: run the check, read the
  output, open the artifact, and for user-facing changes exercise the one flow that proves
  it works. Use before marking any task, feature or fix complete. This is a guardrail; it
  is active by default and skipping it requires explicit approval from the person.
version: 2.0.0
trigger-phrases:
  - "done"
  - "task complete"
  - "should work now"
  - "mark this complete"
tags: [verification, guardrail, quality]
last_reviewed: 2026-12-07
origin: sieve (UI path informed by Devin's testing mode)
---

# Verification before completion

Do not claim success you have not checked. A wrong "done" costs more than an honest "not yet
verified", because the next person builds on it.

## When to use

Before every completion claim: a task, a fix, a deploy, a report to the person or the lead.

## Procedure

1. Name the claim you are about to make, in one sentence.
2. Pick the evidence that would prove it, from the table below. Use the plan's check if the
   task has one.
3. Produce it now. Run the command; do not reuse output from before your last change.
4. Read the output in full: exit code, failures, warnings, skipped tests.
5. Open any artifact the task produced and confirm it matches the claim.
6. For a user-facing change, also run the UI path below.
7. Report: the claim, the exact check, and the result. Quote the line that proves it.

| Claim | Evidence |
| --- | --- |
| Code works | Test suite run after the last edit, exit 0, count of tests run |
| Bug fixed | The reproduction test failed before the fix and passes now |
| Builds | Build command output with no errors |
| Deployed | `curl -sI` on the real URL: status code and a header or body string from the new version |
| File written | The file opened, the relevant lines quoted |
| CI green | The check run's status for the pushed commit, not the local run |

**UI path.** Pick the single most important flow that proves the feature works for a person.
Write it as concrete steps ("click Save at the top right", not "find the save option"). Run
the app, walk the steps, and capture screenshots at desktop (1280 px) and phone (390 px)
widths. Check the browser console for errors. Add more flows only for a genuinely critical
edge case.

## Exit criteria

- The report names the check and quotes its result.
- Any part you could not verify is listed as unverified, with why.

## Red flags

- "This should work", "it compiles so", "I re-read the code": not evidence.
- The output scrolled past and you did not read it: run it again and read it.
- Tests pass but you did not see the count: a runner that ran zero tests also exits 0.
- You verified on localhost and are about to say "deployed".
- A screenshot taken before your last edit.

## Forbidden actions

- Claiming done when a check failed, was skipped, or was not run.
- Editing a test or a check so it passes instead of fixing the work.

## Required from the person

- Approval to bypass, if verification is impossible. Cite why, get a clear yes, log it.

## Used by

builder, verifier, and any role before it reports a result.

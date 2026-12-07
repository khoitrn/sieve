---
name: open-code-review
description: >
  Run a second, independent automated review of a diff with the open-code-review CLI
  (`ocr`) when it is installed, and fold its findings into the normal review. Use for
  larger diffs, higher-stakes changes or unfamiliar code, or when the person asks for "a
  second opinion" or to "run ocr". Complements requesting-code-review, never replaces it,
  and never blocks when the tool is missing.
version: 2.0.0
trigger-phrases:
  - "second opinion on this diff"
  - "run ocr"
  - "automated review pass"
tags: [review, quality, optional-tooling]
last_reviewed: 2026-12-07
origin: adapted from alibaba/open-code-review (external CLI, github.com/alibaba/open-code-review)
---

# Open code review

An optional second pass. `requesting-code-review` is an agent grading work against the plan;
`ocr` is a different model reading the diff line by line. The value is that it is not the
same reviewer marking its own homework.

## When to use

Large diffs, security-sensitive or high-stakes changes, unfamiliar code, or when asked.

Not for: every small task. Not a replacement for the review guardrail.

## Procedure

1. Check once per session: `ocr --version`. If it is missing, or installed but no provider
   and model are configured (`ocr config provider`, `ocr config model`), skip this skill and
   run requesting-code-review alone.
2. Run it on the change's scope only:
   - working changes: `ocr review`
   - one commit: `ocr review --commit <sha>`
   - a branch: `ocr review --from <base> --to <head>`
3. Treat each `ocr` comment as a candidate, not a finding. Confirm it against the code; drop
   the ones you cannot support with a line or an input.
4. Merge the confirmed ones into the requesting-code-review report with the same severities
   and states. One report, not two.
5. Log one line: that `ocr` ran (or was skipped and why) next to the review entry.

## Exit criteria

- Confirmed `ocr` findings appear in the single review report with severity and state.
- The log says whether `ocr` ran.

## Red flags

- Pasting `ocr` output straight into the report without checking it.
- Holding up the task because `ocr` is not installed.

## Forbidden actions

- Installing or configuring `ocr` on the person's behalf.
- Sending code to a provider the person has not configured.

## Used by

verifier.

---
name: writing-plans
description: >
  Break an approved design into small, independent, verifiable slices an unsupervised
  agent can execute without drifting. Use after a design doc or SPEC is signed off, when
  the person says "make a plan", "break this down", "plan the implementation", or before
  any build bigger than one change. Not for one-step fixes.
version: 2.1.0
trigger-phrases:
  - "make a plan"
  - "break this down"
  - "plan the implementation"
  - "slice this up"
tags: [planning, execution]
last_reviewed: 2026-12-08
origin: sieve (slicing rules informed by Devin's published best practices)
---

# Writing plans

Turn an approved design into a task list so precise that a capable worker with no context
and no judgment could follow it and not go wrong. Reliability comes from the size and
independence of each slice, not from the worker being clever.

## When to use

After the design is approved, before implementation starts. In a Sieve run this produces
`PLAN.md` and `tasks.json` in the run folder; in a plain project it is a numbered list saved
next to the design doc.

Not for: a one-line fix (just do it test-first), or a design that is still open (go back to
grill-me).

## Procedure

1. Read the approved design end to end. List every behavior it promises. Each one maps to at
   least one task; anything without a task is a gap to resolve now.
2. Cut the work into slices. A slice is one behavior, touches as few files as possible, and
   fits in one focused session (if a person would need more than about 90 minutes, split it).
3. For every slice, write the three parts:
   - **Location**: exact file paths to create or change.
   - **Change**: what to add or modify, concrete enough that there is nothing to guess.
   - **Check**: the command whose output proves it is done (`npm test -- auth`, `curl -sI
     <url>`), or the file to open and what it must contain. Tag it with its rung from
     `deterministic-first` (shape, static, test, formal, runtime, loop, judgment).
4. Add the Guarantees table from `deterministic-first` at the top of the plan: every
   behavior and every past correction, its rung and its check. Prefer a slice that adds a
   type, lint rule or test over a slice that adds prose; a rung 7 row names its eval.
5. Order slices like a stack: each one builds on the merged state of those before it and
   never on a later one. Mark slices with no dependency on each other as parallel.
6. Make each slice backwards compatible: after it lands, the project still builds and every
   existing test still passes, even if the feature is not finished.
7. Mark the human checkpoints: anything outward-facing (deploy, publish, push to a shared
   branch, sending messages, spending money) gets its own slice that ends with "ask the
   person".
8. Read the list once as the worker would. Wherever you would need to ask a question,
   answer it in the task text.

## Exit criteria

- Every behavior in the design maps to a task, and every task maps back to the design.
- Every task has location, change and a runnable check tagged with its rung.
- The plan opens with a Guarantees table; nothing sits on rung 7 that a higher rung could
  enforce.
- No task depends on a later task; parallel tasks are marked.
- Outward-facing actions sit in their own tasks that end in a person's approval.

## Red flags

- A task goal contains "and": it is two tasks.
- "Refactor as needed", "clean up", "handle edge cases": not a task until it names the file
  and the case.
- A check that reads "verify it works" or "looks good": replace it with a command or a file
  and its expected content.
- Wide-and-deep slices (a whole new subsystem in one task): reliability drops fast with size;
  cut it into thin, shallow slices instead.
- A slice whose only output is a rule, comment or AGENTS.md line: check `deterministic-first`
  for a lint rule, type or test that does the same job.
- You are adding a task the design never asked for: that is a return to the grill, not a task.

## Forbidden actions

- Starting implementation while writing the plan.
- Inventing scope beyond the approved design.
- Bundling an irreversible action into a task with other work.

## Advice

- Over-specify where a wrong guess is expensive (names, paths, data formats); under-specify
  where the worker can reasonably decide (local variable names, helper structure).
- If a slice needs a fact you do not have (a token, an account, a decision), list it under
  "Required from the person" at the top of the plan.

## Used by

interviewer (writes the plan), lead (checks and assigns it).

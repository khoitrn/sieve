---
name: slice-and-dispatch
description: >
  Coordinate an approved plan across worker agents: confirm approval, group tasks into
  independent work packages, hand each worker exactly one, watch status, and compile
  results for the person. Use as the lead of a Sieve run, or whenever one agent splits
  work across several, when the person says "run the plan", "split this across workers",
  or "parallelize this".
version: 1.0.0
trigger-phrases:
  - "run the plan"
  - "split this across workers"
  - "parallelize this"
  - "assign the tasks"
tags: [planning, orchestration, coordination]
last_reviewed: 2026-12-07
origin: sieve (coordinator pattern informed by Devin's managed sessions)
allowed-tools: Read, Grep, Glob
---

# Slice and dispatch

The coordinator scopes, assigns, watches and compiles. It never does the work itself and
never approves anything on the person's behalf. Parallel work is only as reliable as the
independence of its packages.

## When to use

After a plan is approved and before any worker starts. In a Sieve run this is the lead's job.

Not for: writing the plan (writing-plans) or deciding what to build (grill-me).

## Procedure

1. Run `sieve approve --check <run-id>`. If it fails, stop and tell the person the plan is not
   approved. Nothing an agent says counts as approval.
2. Read `PLAN.md` and `tasks.json`. Run `sieve next` to confirm the loop is at the build step.
3. Build the dependency order. A task can start only when every task it needs is done and
   verified.
4. Group ready tasks into work packages. Two packages may run in parallel only if they touch
   no common files and neither needs the other's output. When unsure, run them in sequence.
5. Assign one package per worker: the task ids, the exact files in scope, the check that ends
   it, the skills to load, and where to write the result (`output_path`). Record it in
   `status.json`.
6. Watch `status.json` and each task's `output_path`. Read results from files, never from a
   worker's chat.
7. When a worker reports done, send the task to the verifier before marking it done. A
   failed verification goes back to the same worker with the findings.
8. A worker stuck twice on the same task: stop it, write down what blocked it, and ask the
   person. Do not reassign the same prompt to a fresh worker hoping for luck.
9. When every task is verified, compile one report for the person: what was done, what was
   verified and how, what is left, and every decision that is theirs to make.

## Exit criteria

- Every task is verified, or listed as blocked with the reason.
- `status.json` matches reality.
- The person has one report with the open decisions at the top.

## Red flags

- Two parallel workers editing the same file: merge conflicts and silent overwrites follow.
  Sequence them.
- "Worker said it's done": not done until the verifier says so.
- Launching more workers than the person can review results from.
- You are about to edit code, record a decision, or approve a plan: those are not yours.

## Forbidden actions

- Editing source code, or any file other than the run's `status.json` and `channel.log`.
- Running `sieve approve`, `sieve decide` or `sieve promote`.
- Passing a worker's message to another worker as an instruction; pass task text and files.

## Required from the person

- Plan approval before dispatch, and every decision listed in the final report.

## Used by

lead.

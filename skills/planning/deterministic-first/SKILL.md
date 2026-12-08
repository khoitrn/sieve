---
name: deterministic-first
description: >
  Decide how each promised behavior and each correction gets enforced, pushing it into code
  (types, lint rules, tests, proofs, runtime checks) before prose (rules, skills, comments).
  Use when planning a feature, writing the Verification field, after the person corrects an
  agent, or when tempted to add a line to AGENTS.md. Not for running the checks themselves
  (verification-before-completion).
version: 1.0.0
trigger-phrases:
  - "make this a check"
  - "how do we enforce this"
  - "stop the agent doing this again"
  - "add a rule"
tags: [planning, verification, quality]
last_reviewed: 2026-12-08
origin: sieve (ladder informed by Lauren Tan's AI Engineer talk on trusting agents)
---

# Deterministic first

Every guarantee in a plan gets the highest rung on the ladder that can enforce it. Code is
reproducible and agents copy what the codebase shows them; prose drifts, goes stale and gives
the next agent an excuse. The failure this prevents: a plan whose safety rests on rules
nobody can check, so the same mistake comes back every few runs.

## When to use

While writing a plan or the design doc's Verification field, and every time the person
corrects an agent. Not for: running the checks (verification-before-completion) or finding
a bug's cause (systematic-debugging).

## The ladder (highest first)

1. **Codebase shape**: make the wrong thing hard. Types that make illegal states
   unrepresentable, deep modules with clear boundaries, directory structure that carries
   context, codemods on the syntax tree for repo-wide changes, deleting dead code and legacy
   APIs so nobody copies them.
2. **Static analysis**: type checking, custom lint rules with error messages that name the
   root-cause fix, formatters, import-boundary and dependency rules, dead-code and
   unused-export detection.
3. **Testing**: integration and end-to-end before unit; snapshot and golden tests;
   property-based tests and fuzzing; model-based, differential and contract tests; mutation
   testing to prove the tests would catch a bug.
4. **Formal methods**: model checking (TLA+) for multi-party flows, proof assistants (Lean,
   Coq) for algorithms, SMT solvers (Z3), design by contract.
5. **Runtime**: assertions and invariants, deterministic simulation, record and replay,
   tracing, feature flags, canary releases; a driver or CLI the agent can run the app with.
6. **Feedback loop**: CI gates, hermetic builds, sandboxes, a fast local test command, evals.
7. **Agent judgment**: rules, skills, prompts and code review, only for what no rung above
   can decide, and each one with an eval that shows it changes outcomes.

## Procedure

1. List every behavior the design promises and every correction the person has made.
2. For each, walk the ladder from rung 1 down and stop at the first rung that can enforce it.
   Cost matters less than it did: agents make rungs 3 and 4 cheap to write and maintain.
3. Write the Guarantees table into the plan or design doc:
   `| Behavior | Rung | Check (file or command) | Fails how |`. "Fails how" is the error the
   next agent will see; it must name the fix, not just the symptom.
4. For a correction on rung 1 or 2, add two tasks: one that adds the check (it fails on the
   existing bad pattern), one that removes the existing occurrences so the check passes.
5. For anything left on rung 7, name the eval that proves the rule helps, or write it down
   as an open question.
6. Pick the verification artifact a reviewer will look at instead of the diff: test output,
   a screenshot or video, a state chart, a proof result.

## Exit criteria

- Every behavior and correction has a row in the Guarantees table with a runnable check.
- No row sits on rung 7 when a higher rung could enforce it; every rung 7 row names an eval.
- Each correction on rung 1 or 2 has a task to clean up existing occurrences.

## Red flags

- "Add a line to AGENTS.md so it doesn't happen again": find the lint rule, type or test
  first.
- A code comment explaining why a workaround is fine: the workaround is the bug; fix the root
  cause or ban the pattern.
- An API that needs nuance to use well: ban it in product code or wrap it, do not document it.
- A check whose error message says what is wrong but not what to do: rewrite the message.
- Treating one small correction as a permanent rule in prose: encode it narrowly or drop it.

## Forbidden actions

- Adding a rule, skill or prompt for something a deterministic check can enforce.
- Leaving the old pattern in place after banning it: agents copy what they see.
- Calling a rung 7 guarantee verified without an eval.

## Advice

- Most token spend should go to verification, not generation. That is the point.
- Before automating a loop, make sure one pass of it produces good work; automation copies
  slop as faithfully as quality.

## Used by

interviewer (Guarantees table at freeze), builder (corrections and workarounds during a task).

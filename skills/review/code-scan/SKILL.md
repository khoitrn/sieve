---
name: code-scan
description: >
  Run one typed, read-only scan of a codebase (dead code, test coverage gaps,
  performance, accessibility, code quality, security smells, or a custom pattern) and
  produce findings with file and line, impact and a state, ready to become tasks. Use
  when the person says "scan for", "find dead code", "where are we missing tests",
  "audit accessibility", or as the scanner role in a Sieve run.
version: 1.0.0
trigger-phrases:
  - "scan for"
  - "find dead code"
  - "where are we missing tests"
  - "audit accessibility"
tags: [review, scan, quality]
last_reviewed: 2026-12-07
origin: sieve (scan types informed by Devin Code Scans)
allowed-tools: Read, Grep, Glob
---

# Code scan

A scan is a search with a question, not a vibe check. One scan type per pass, every finding
pinned to a line, and nothing edited.

## When to use

Before a cleanup or hardening plan, when picking up an unfamiliar codebase, or on a cadence.

Not for: reviewing a specific diff (requesting-code-review) or fixing what you find (that is
a builder task from the plan).

## Procedure

1. Pick exactly one scan type and write its question:
   - **dead-code**: what is defined but never reached (exports, routes, flags, dependencies)?
   - **test-coverage**: which user-facing flows and branches have no test?
   - **performance**: where does work grow with input size, repeat, or block (N+1 queries,
     work in loops, sync I/O on hot paths, unbounded lists)?
   - **accessibility**: missing labels and alt text, keyboard traps, focus states, contrast,
     reduced-motion support?
   - **quality**: duplicated logic, functions doing several jobs, misleading names?
   - **security-smells**: secrets in code, string-built queries or shell commands, missing
     auth checks, unsafe deserialization?
   - **custom**: the person's question, word for word.
2. Map the scope: languages, entry points, the folders that matter. Skip vendored, generated
   and build output folders.
3. Search systematically with Grep and Glob; read the hits in context. For dead code, confirm
   zero references across the whole repo, including dynamic uses (string routes, config).
4. For each finding write: id, file:line, what is wrong, why it matters, impact (high, medium,
   low), confidence (confirmed or suspected), and a one-line suggested fix.
5. Start every finding in state **open**. The person or lead moves it to **assigned**,
   **fixed** or **dismissed**.
6. Return the report as your reply (the scanner role has no write access; a role that can
   write puts it at the task's output path): the question, scope, counts by impact, then
   findings sorted by impact.

## Exit criteria

- One scan type, stated question and scope.
- Every finding has file:line and a confidence; suspected ones say what would confirm them.
- Nothing in the repo changed.

## Red flags

- A finding without a line number: it is an impression, not a finding.
- "Unused" based on one grep: check re-exports, dynamic imports, string references and tests.
- Fifty low-impact findings burying three high ones: sort and summarize.
- Mixing scan types in one pass.

## Forbidden actions

- Editing, formatting or deleting any file.
- Running code, installs or network calls during the scan.
- Reporting a secret's value; report its location only.

## Used by

scanner.

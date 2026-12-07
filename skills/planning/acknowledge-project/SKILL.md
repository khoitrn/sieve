---
name: acknowledge-project
description: >
  Absorb and confirm the current state of an existing project, and record how to set it
  up, run, test and deploy it, before proposing or changing anything. Use when working on
  a project that already exists, when the person says "my project", "the current
  codebase", "where we left off", or when continuing prior work.
version: 2.0.0
trigger-phrases:
  - "current project"
  - "where we left off"
  - "continue working on"
  - "existing project"
tags: [planning, context, onboarding]
last_reviewed: 2026-12-07
origin: sieve (command recording informed by Devin's environment blueprints and DeepWiki)
---

# Acknowledge project

Understand what is already here before touching it. Do not re-litigate settled decisions,
and do not invent context that should come from the project. Leave behind a short record
so the next agent does not rediscover the same commands.

## When to use

Any task on a project that already exists. Runs before skill selection on Path B.

Not for: a brand new idea with nothing built (use grill-me).

## Procedure

1. Read silently first, in this order: `PROGRESS.md`; `AGENTS.md` or `CLAUDE.md`; the README;
   package or build manifests (`package.json`, `pyproject.toml`, `Makefile`, `wrangler.*`);
   test config; CI workflows; `git log --oneline -20`; `git status`.
2. Check the docs against reality: is the latest commit newer than PROGRESS.md's "last
   completed"? Is there a second checkout or branch that is ahead? Note every mismatch.
3. Build a short repo map: the five to ten files or folders that matter, each with one line
   on what it does and a path citation (`src/auth/session.ts:40`). Claims without a path are
   guesses.
4. Find the commands by running or reading them, not assuming: install, dev server and its
   port, test, lint, build, deploy. Mark each as "ran it" or "read it in <file>".
5. Record steps 3 and 4 where the next agent will look: the project context in a Sieve run
   (`sieve context`; only the person edits it, so propose the text), otherwise a short
   section in PROGRESS.md or the file it points to. Keep it under 30 lines.
6. State your understanding back: what the project is, what is decided, what is next, and
   every mismatch from step 2. This is confirmation, not a discovery interview.
7. If the person's framing and your read conflict, name exactly where and ask which is right.
8. Suggest the next step from PROGRESS.md's "next up", or start a scoped feature grill if the
   ask is new.

## Exit criteria

- The person confirmed your summary or corrected it.
- Every mismatch between docs and code is either resolved or written down.
- Setup, run, test and deploy commands are recorded with how you know each one.

## Red flags

- "I'll just quickly change X first": you have not finished step 6.
- PROGRESS.md is missing on an existing project: ask before assuming greenfield rules.
- You are proposing a pattern the project does not use (a new test runner, a second state
  store): respect existing conventions unless the person asks to change them.
- A command in the README fails when run: record that, do not silently work around it.

## Forbidden actions

- Editing project files before the summary is confirmed.
- Asking the person to re-explain something that is already written down.
- Running deploy or publish commands to "find out" what they do.

## Used by

interviewer, lead.

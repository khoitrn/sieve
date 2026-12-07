---
name: skill-stocktake
description: >
  Audit the whole skill catalog for overlap, staleness, standard compliance and real
  usage, and give each skill a verdict with an evidence-backed reason. Use on a periodic
  cadence, after `sieve check` surfaces a backlog, or when the person says "stocktake the
  skills", "audit the catalog", or "which skills are still earning their place". Not for
  one skill mid-task; flag that in STALE.md.
version: 2.0.0
trigger-phrases:
  - "stocktake the skills"
  - "audit the catalog"
  - "which skills are still earning their place"
  - "skill stocktake"
tags: [maintenance, catalog, quality]
last_reviewed: 2026-12-07
origin: ECC adaptation (skill-stocktake pattern, scaled down for sieve's file-based catalog)
---

# Skill stocktake

The catalog grows by use. This is the other half: confirm every skill still earns its place.
`sieve check` gives the numbers (staleness, pending items); this skill adds the judgment.

## When to use

On a cadence (monthly is a good default), when `sieve check` reports a backlog, or after a
batch of new skills lands.

## Procedure

1. Run `sieve check` and `sieve validate --strict`. Note stale skills, pending PROPOSED.md and
   STALE.md lines, and any skill failing the standard.
2. For each skill in `sieve.index.json`, count real use: grep its name in `HISTORY.jsonl` and,
   in Sieve runs, in the ledger (`sieve ledger`). Zero hits is a signal, not a verdict; a
   guardrail can be quiet because nothing tripped it.
3. Read STALE.md and any `run-retro` output that names a skill.
4. Judge each skill on:
   - **Overlap**: does another skill, AGENTS.md or PROGRESS.md already do this job?
   - **Currency**: are the tools, commands and conventions it names still true? Run them.
   - **Usage**: is it firing, and did it help when it fired?
   - **Fit**: is it in the right pillar and loaded by the roles that need it?
5. Give one verdict per skill, with a reason specific enough to act on:
   - **Keep**, **Improve** (right job, weak execution), **Update** (drifted from reality),
     **Merge** (overlaps another), **Retire** (no longer earns its place).
6. Report the verdicts to the person as a table: skill, verdict, reason, evidence.
7. Record one `HISTORY.jsonl` line for the stocktake. For each Merge or Retire the person
   confirms, add a PROGRESS decision-log line and change `skills/` and `sieve.index.json`
   together.

## Exit criteria

- Every catalog skill has a verdict and a reason that names what was checked.
- Merge and Retire verdicts have the person's explicit yes before anything changes.

## Red flags

- "Still relevant", "looks fine", "unchanged": not reasons. Say what you checked.
- Judging by age or by who wrote it. Read `origin` for context only.
- Proposing a new results file or database for this. HISTORY.jsonl, PROGRESS.md and STALE.md
  are the store.

## Forbidden actions

- Deleting, merging or moving a skill without the person's confirmation.
- Editing skill bodies during the stocktake; Improve and Update are follow-up tasks.

## Required from the person

- Sign-off on every Merge and Retire.

## Used by

No run role: it needs `sieve check` and the person's sign-off, so it runs in an interactive
session with the person.

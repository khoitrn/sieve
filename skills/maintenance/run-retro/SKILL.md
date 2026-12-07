---
name: run-retro
description: >
  Review a finished run or work session: build a timeline of what went wrong and what
  helped, rate each issue's impact, write an improved starting prompt, and turn lessons
  into skill updates the person can approve. Use at the end of a run, after a session
  that went badly or took far longer than expected, or when the person says "retro",
  "what went wrong", or "learn from this session".
version: 1.0.0
trigger-phrases:
  - "retro"
  - "what went wrong"
  - "learn from this session"
  - "why did that take so long"
tags: [maintenance, learning, growth-loop]
last_reviewed: 2026-12-07
origin: sieve (informed by Devin's Session Insights and skill suggestions)
allowed-tools: Read, Grep, Glob
---

# Run retro

Sieve's catalog grows by use. This is where use becomes a lesson: every corrected mistake
should leave a trace so the next run does not repeat it.

## When to use

At the end of every run worth learning from, and always after a run that needed many
corrections from the person or ran far past its plan.

Not for: judging the whole catalog (skill-stocktake) or fixing the bug that went wrong
(systematic-debugging).

## Procedure

1. Gather the record: the run's `PLAN.md`, `tasks.json`, `status.json`, `channel.log`, the
   ledger (`sieve ledger`), commits (`git log`), and the person's messages. In a plain project,
   use `HISTORY.jsonl`, PROGRESS.md and git.
2. Write a timeline of key events, each one line: what happened, and whether it was progress,
   an obstacle, or a recovery.
3. List the issues. For each: a label (environment, wrong assumption, unclear scope, missing
   skill, skill misfired, tool blocked, flaky check), impact (high, medium, low), and what it
   cost (retries, person's corrections, time).
4. Check size: if the run had more tasks or corrections than one person can review in one
   sitting, note that the plan should have been split.
5. Write an improved starting prompt for the same goal: add the context that was missing,
   front-load what the agents learned late, and state the success check.
6. Turn each lesson into exactly one of:
   - a STALE.md line, when an existing skill was wrong or misled the agent;
   - a PROPOSED.md line, when a missing skill would have prevented the issue;
   - a draft in `staging/<name>/SKILL.md`, when the fix is clear and repeatable (the person
     promotes it);
   - a proposed line for the project context (commands, ports, gotchas), which only the person
     edits.
7. Report to the person: top three issues, the improved prompt, and the proposed changes.
8. Append one `HISTORY.jsonl` line: `{"event":"retro", ...}` with the counts.

In a Sieve run the lead may write only `status.json` and `channel.log`: put the proposed
STALE, PROPOSED, staging and context lines in the report, and the person applies them.

## Exit criteria

- Every high-impact issue maps to a STALE, PROPOSED, staging draft or context proposal.
- The improved prompt exists.
- Nothing was promoted or edited in `skills/` without the person.

## Red flags

- "Nothing went wrong" on a run that needed corrections: read the person's messages again.
- Blaming the model or "randomness": find the missing context or check instead.
- A lesson with no destination file: it will be lost.

## Forbidden actions

- Editing live skills in `skills/` or the project context directly.
- Including secrets, tokens or private notes in the retro text.

## Used by

lead, any role at the end of a session.

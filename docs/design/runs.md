# Design doc: Sieve runs

Status: approved
Path: feature on existing project
Last updated: 2026-12-02

## 1. Goal

Turn a conversation into a supervised multi-agent job without the agents ever approving their own work, and without writing anything into the project repo. Done when `npm test` passes the runs self-tests: state stays outside the repo, approval requires a person at a terminal, editing a plan revokes approval, the guard blocks agent approval and ledger writes, and recall rebuilds a run from disk.

## 2. Context

Sieve already provides grill-me (the conversation), writing-plans (task breakdown) and the design-doc template. Runs reuse them. Motivation: in multi-agent tests, agents followed forged "already approved" messages from other agents, and a deterministic ledger check caught forgeries better than model-based monitors. So approval lives in code.

## 3. Tools

Claude Code (subagents, `--settings`, `--append-system-prompt`, PreToolUse/Stop/SessionEnd hooks), bash, git, sha256. Off the table: any agent writing to the ledger; storing run state in the project repo.

## 4. Loop

drill (interviewer, grill-me; not plan mode, so it can save sources and notes) -> "freeze it" -> SPEC.md + PLAN.md + tasks.json in ~/.sieve/state/<repo>/runs/<id>/ -> `sieve approve` (person, TTY) appends a hash-chained ledger entry -> lead checks `sieve approve --check` -> workers -> verifier -> `sieve recall` any time.

## 5. Verification

`scripts/test-runs.mjs`, wired into `npm test` and `prepublishOnly`.

## 6. Human checkpoint

Approval of every frozen plan, and any push, deploy, or destructive command (blocked by the guard; a person runs them by hand).

## Open questions

- Dispatcher (`sieve run <id>`) that drives herdr panes automatically.
- Workers as a separate OS user so they cannot reach the ledger at all.

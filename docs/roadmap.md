# What is next for Sieve

Sieve works today for supervised runs: you open a terminal for each agent yourself. These are
the next pieces, roughly in order. Security items refer to `docs/design/runs-security.md`.

## 1. Prove it on real machines
- Run `sieve doctor` and a full knowledge loop (drill, reader, promote, synthesizer, decide)
  in real Claude Code on macOS, and fix what breaks.
- Confirm the skill plugin loads (`--plugin-dir`): in a drill, ask which `sieve:` skills it has.
- Confirm the sandbox blocks writes outside the project and non-registry network access.

## 2. The dispatcher (`sieve run <id>`), parked
- Parked 2026-12-21: it was designed around the herdr terminal, which the owner dropped. It needs a new design.
- Starts workers for an approved plan, hands each its task, and collects results,
  so agents work without you opening every terminal. Nothing should run unattended before this
  and items 3 and 4 exist.

## 3. Stronger boundaries for unattended runs
- A separate `sieve-worker` macOS user for workers (S5, S11).
- Touch ID signing for approvals (S1).
- Receipts written to a log the worker user cannot change (S10).
- Real budgets enforced by the dispatcher (S14).

## 4. Monitoring
- A cheap triage layer that scores sessions from guard receipts, so the expensive review
  (reading agent messages) runs only where it is worth it. Set thresholds from real receipts.
- An adaptive red-team loop (`sieve redteam`) that tries to get past the guard and the
  monitor knowing how they work.

## 5. Reach
- Linux guards: `install-guards` and the guard paths are macOS-only today
  (`/Library/Application Support`). Linux needs `/etc/claude-code/managed-settings.json` and a
  root-owned prefix, plus bubblewrap for the sandbox.
- Publish a new `sievekit` version to npm with provenance and 2FA (S13), so the npm page
  matches this README.

## 6. Community skill hub (sievekit.khoitrn.com)
- A place where people publish skills for each other. Needs its own grill first: a skill is
  instructions agents with shell and git access will follow, so an uploaded skill is a
  prompt-injection supply chain. At minimum: the registry's security scan, `--strict`
  validation, a visible "unverified" label, review before anything is curated, and per-user
  rate limits. sievekit.khoitrn.com redirects to sieve.khoitrn.com until then.

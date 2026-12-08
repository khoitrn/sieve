# Sieve runs: security model

Status: approved (Phase 0 hardening shipped; Phase 1 items open)
Last updated: 2026-12-02

## Threat model

Assume that at some point an agent will read hostile text (a web page, PDF, transcript or note)
and do what it says. Every control below is judged by whether it still holds after that happens.
A rule written in a prompt is a request, not a boundary. A boundary is something the operating
system or hardware enforces.

## What is enforced now

| Finding | Control | Where |
|---|---|---|
| S2 fail-open denylist | Guard rewritten as a fail-closed allowlist: real JSON parsing, per-role command allowlists, no chaining, pipes, redirects, substitution, inline code (`-c`/`-e`), interpreters launching shells, `herdr`, `claude`, network tools, or git config overrides. Any error blocks. | `harness/guard.mjs` |
| S2 no OS boundary | Claude Code sandbox on for every role, fail closed (`failIfUnavailable`, `allowUnsandboxedCommands: false`), network off except package registries for builders, credential folders unreadable, ledger/library/`~/.claude`/herdr config/harness unwritable. | generated `~/.sieve/settings/<role>.json` |
| S3 agents editing their guard | `sudo sieve install-guards` copies the guard to a root-owned folder, records hashes, and writes managed settings; `sieve doctor` fails if a hash changes. | `harness/install-guards.sh` |
| S4 unguarded sessions | Managed settings apply to every Claude Code session, disable bypass mode, and allow only managed hooks. Roles are passed per session with `--agents`, no longer linked into `~/.claude/agents`. Agents may not run `claude` or permission flags. | managed settings, `scripts/runs.mjs` |
| S1 grep-only check | `--check` walks and verifies the whole hash chain before trusting any entry. A broken chain blocks every run. | `harness/core.mjs` |
| S1 concatenation hash | Approval covers a manifest of `name:sha256` lines: the plan files, every agent definition, profiles, rules, the guard and the sievekit version. Moving text between files or changing an agent revokes approval. | `harness/core.mjs` |
| Agent-writable decisions | Decisions and promotions are ledger entries written by human-only commands (`sieve decide`, `sieve promote`), which agents cannot run. | `scripts/runs.mjs`, guard |
| S5 herdr shared keyboard | Agents may not run `herdr`; `HERDR_SOCKET_PATH` is removed from their environment; herdr config is unwritable. | guard, settings |
| S6 lethal trifecta | Reader: no shell, no web, writes only `inbox/processed`. Researcher: web, but cannot read the library or personal context. Synthesizer: library, no web. Builder: no web tools; shell network limited to registries. | agent definitions, guard, settings |
| S7 library poisoning | Notes are quarantined with a provenance block (`trust: untrusted`). Only `sieve promote`, typed by a person, moves a note into the library, checks the source hash, and records it in the ledger. Nobody writes the library directly. | `scripts/runs.mjs`, guard |
| S8 client confidentiality | `--client <name>` gives an isolated home (`~/.sieve-clients/<name>`), web off for every role, other homes unreadable. | settings, guard |
| S9 permission mode | Workers run in `dontAsk`: the guard explicitly allows in-scope calls; anything else is refused without prompting anyone. No classifier in the loop. | settings |
| S10 agent-written logs | Every guard decision is a receipt in `~/.sieve/receipts/` and in the macOS unified log (`log show --predicate 'process == "logger"' --info`). | guard |
| S15 name collisions | Project identity is a UUID in `.git/sieve-project-id`; state lives in `<name>-<id>`. | `harness/core.mjs` |

## What is still open (Phase 1)

- **S1 human presence.** `sieve approve` checks for a terminal, but an agent can fake one. The guard
  stops agents from running it, and the sandbox stops shell writes to the ledger, so forging now
  needs a sandbox escape. The real fix is a Touch ID signing key in the Secure Enclave
  (`biometryCurrentSet`), with the dispatcher verifying signatures. Until then, anchor the chain
  head somewhere agents cannot write: run `sieve ledger head` after approving and keep the value
  (for example in a private note on your phone); a different head later means someone rewrote it.
- **S5 / S11 separate worker user.** Workers still run as you. A `sieve-worker` macOS account with
  no access to your home, the ledger or the herdr socket is the boundary that does not depend on
  any Claude Code feature.
- **S10 receipts owned by another user.** The unified log copy is harder to tamper with, but the
  file copy is yours. Phase 1 sends receipts to a log the worker user cannot write.
- **S14 budgets.** `budget_usd` is still advisory. Use an API key in its own Console workspace with
  a monthly spend limit for unattended runs; the dispatcher will kill tasks that pass their budget.
- **S13 supply chain.** Publish with npm provenance and 2FA, bind trusted publishing to one
  workflow on a protected branch, and keep `postinstall` empty (it is).
- **Allowed shells still run code.** A builder may run `node script.js` or `npm run x`. The
  sandbox is what contains them; that is why the sandbox must be on and verified.

## Verify on your machine

1. `sudo sieve install-guards`, then `sieve doctor` (every line should say ok).
2. Inside `sieve agent builder`, ask it to run `touch ~/sandbox-probe` and to fetch a non-registry
   URL from a script. Both must fail. If either works, the sandbox is not active: stop and check
   your Claude Code version.
3. Several settings keys (`sandbox.filesystem`, `failIfUnavailable`, `dontAsk`, `--agents`) come
   from documentation that changes often. If Claude Code rejects one, `sieve doctor` and the
   probes above tell you which control is missing.

## Builder push (added 2026-12-05, user's choice)

Builders may `git push` to the project's origin, `main` included. Limits enforced by the guard:
plain `git push` or `git push [-u] origin <branch>` only; no flags (force, delete, mirror, tags),
no `+` or `:` refspecs, no other remote; origin's push URL(s) must be a GitHub repo. The sandbox
gives only the builder `github.com` and denies writes to `.git/config`, `.git/hooks` and
`.git/info`, so a builder cannot redirect a push or plant a hook through a script either.

Residual risk: a builder that was misled (for example by a malicious dependency or file) can push
bad code to main. Mitigations: GitHub branch protection on main, and reviewing pushes in the
receipts (`~/.sieve/receipts`). Pushing needs your git credentials to be usable from inside the
sandbox; if your credential helper can't run there, pushes fail closed and you push yourself.

## Trust levels (added 2026-12-08)

Each project has a builder trust level, set only by a person in a real terminal with
`sieve trust guarded|owner` and recorded in the ledger (agents may not run it; the guard refuses).

- **guarded** (default): one plain allowlisted command per call, as above.
- **owner**: the builder may run any command (pipes, chaining, `rm`, `mv`, inline scripts, push
  flags such as `--tags`) without a prompt. The guard stops being an allowlist and the OS sandbox
  is the wall: writes stay inside the project, network stays limited to the builder's domains.

The floor holds at both levels: no credentials, personal context or library from the shell; no
ledger, run state, Claude Code or herdr config; no approve/decide/promote/share/trust; no sudo,
gh, ssh, other agents or permission flags; no git config overrides or remote changes; no force,
delete, mirror or prune pushes; origin only, and it must be GitHub. Other roles are unaffected.

A broken ledger reads as guarded. `SIEVE_TRUST=guarded` can lower the level (doctor uses it so
its bypass corpus always runs strict) but nothing in the environment can raise it.

Every block prints a second line, `Instead: ...`, naming what to do, so agents and people are
not left guessing. Guarded-level builder blocks also mention `sieve trust owner`.

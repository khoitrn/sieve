# What works and what doesn't

Sieve is alpha. As of December 22, 2026:

[All docs](../README.md)

| Part | State |
|---|---|
| `sieve team` and the job board | Tested in a plain terminal, in new and existing projects |
| Guard, ledger and run commands | Covered by automated tests; `sieve doctor` checks your install |
| Security tamper check | Runs in `npm test` and CI ([details](security-checks.md)) |
| A full job from start to finish with the team files | Not done yet |
| Codex and Antigravity | Their docs say they read `AGENTS.md`; no full job run in either |
| Automatic save and resume when an AI stops | Not built; write `HANDOFF.md` yourself |
| Supervised runs outside macOS or Claude Code | Not supported |
| Unattended runs | Not supported; open items are in [the security design](../design/runs-security.md) |
| `main` protected on GitHub | Not yet, so the tamper check can be edited by anyone who can push |

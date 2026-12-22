# Security checks

`node scripts/security-check.mjs` runs in `npm test` and in CI. It fails when a file that enforces
security changes, or when one of the rules below is broken. This is not a claim of compliance with
any standard. The references say which risk each control is meant to reduce.

| Control | Related items |
|---|---|
| Guard, installer, workflows and checks are hashed; a change must be recorded and reviewed | OWASP A08:2025 Software or Data Integrity Failures, ASI10 Rogue Agents; SSDF PS.1 |
| Workflow actions are pinned to commit hashes | OWASP A03:2025 Software Supply Chain Failures; SSDF PW.4 |
| Workflows declare their permissions, never `write-all` | OWASP A02:2025 Security Misconfiguration |
| No dependencies and no install scripts | OWASP A03:2025, ASI04 Agentic Supply Chain Vulnerabilities |
| Guard stays fail-closed (tests in `scripts/test-runs.mjs`) | OWASP A10:2025, ASI02 Tool Misuse, ASI05 Unexpected Code Execution |
| Installed guard settings keep bypass mode off and allow only managed hooks | ASI03 Identity and Privilege Abuse |

Versions used: [OWASP Top 10:2025](https://top10.owasp.org/2025/),
[OWASP Top 10 for Agentic Applications 2026](https://genai.owasp.org/top-10-for-agentic-applications-2026/),
and [NIST SSDF 1.1](https://csrc.nist.gov/pubs/sp/800/218/final). SSDF 1.2 was still a
[draft](https://csrc.nist.gov/pubs/sp/800/218/r1/ipd) when this was written (December 2026).

## What this does not stop

Anyone who can push can also run `--update` and edit these checks. The check makes such a change
visible. Only GitHub can refuse it: protect `main` (Settings, Branches), require a pull request,
require review from code owners, require the `validate-skills` check, and block force pushes.

## Side effect to know about

`sudo sieve install-guards` turns on `allowManagedHooksOnly` for every Claude Code session on that
Mac, so hooks defined inside a project do not run there.

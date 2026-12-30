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

To run one folder's own guard anyway, opt it in. The scripts are copied to the protected Sieve
folder and run as managed hooks, only for sessions in that folder:

    sudo sieve project-guard add ~/code/my-project --pre .claude/hooks/guard.py \
      --stop .claude/hooks/on_stop.py --with scripts/helpers.py

Read the scripts first, because they are what you are trusting. Run `add` again after they change.
`sudo sieve project-guard remove <folder>` undoes it. Limits: a session started outside the folder
that only reaches into it with a command is not covered, and nor is a worktree kept elsewhere.
The block on a timeout needs Claude Code 2.1.295 or newer.

### Is the guard on in this session?

Every Claude Code session on that Mac starts with a line that says so, to you and to the agent:

| Line | Meaning |
|---|---|
| `Sieve guard: on.` | The installed files match what you installed |
| `Sieve guard: OFF or changed.` | They don't. Run `sieve doctor` |
| `This project's own guard: on.` | You opted this folder in and its guard acts here |
| `This project's own guard: OFF.` | The project has hooks, but the lock stops them. The line gives the command to opt in |
| `Project guard: OFF for <folder>` | You started one or more folders above it. Start again inside it |
| No line at all | The guards are not installed, or Claude Code did not run them |

The line only informs. It can't see a session that starts somewhere unrelated and reaches into the
folder later. After updating Sieve, run `install-guards` again to get it.

A notification script (one that only tells you something) uses `--on` instead, for
`UserPromptSubmit`, `Notification` or `Stop`:

    sudo sieve project-guard add ~/code/my-project \
      --on UserPromptSubmit=.claude/hooks/notify.py \
      --on Notification:permission_prompt=.claude/hooks/notify.py \
      --on Stop=.claude/hooks/notify.py

It runs in the background, can never block Claude, and runs only while the project's file still
matches what you approved. `sieve project-guard list` shows a file that changed.

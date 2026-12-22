# Sieve

### Your AI says "done". Sieve asks who checked.

A small team for your coding agent: one request, the fewest roles that can finish it, and a job board
that will not close a job nobody checked. Plain files and one script, for any AI tool or a bare terminal.

[![validate](https://github.com/khoitrn/sieve/actions/workflows/validate.yml/badge.svg)](https://github.com/khoitrn/sieve/actions/workflows/validate.yml)
![status](https://img.shields.io/badge/status-alpha-orange)
![node](https://img.shields.io/badge/node-%3E%3D18-green)
![dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)
![license](https://img.shields.io/badge/license-MIT-blue)

[Website](https://sieve.khoitrn.com) · [Docs](docs/README.md) · [What works](docs/reference/status.md) · [Roadmap](docs/roadmap.md) · [Security](.github/SECURITY.md)

![You ask Master plan for a list. It wakes one team and the others stay asleep.](docs/images/smallest-team.png)

## Try it in 30 seconds

```sh
cd your-project
npx github:khoitrn/sieve team     # adds team/, AGENTS.md and HANDOFF.md; keeps your files
```

Open the folder in your AI tool and ask for one thing. Jobs land on a board you can read anywhere.
The board refuses a shortcut:

```console
$ node team/board.mjs new "Find 20 buyers" sales "20 rows with links" "no contact" "1 hour"
saved T-1
$ node team/board.mjs set T-1 status=done
repeat the goal and done_when in readback before you start
done needs key_findings
someone or something other than the owner must check it (checked_by)
```

## Why Sieve

| A plain agent session | With Sieve |
|---|---|
| One agent plans, builds and approves itself | Each job is checked by a script or someone who did not do it |
| Every request gets the same big setup | The smallest team that can finish it |
| Context dies with the chat | Jobs and handoff notes are files in your repo |
| Rules live in one vendor's memory | Plain Markdown that any tool can read |

## Three ways in

| You want to | Start here | Needs |
|---|---|---|
| Run a small team | [Use the team](docs/guides/team.md) | Node 18+ |
| Add a sandbox, a guard and your sign-off | [Supervised runs](docs/guides/supervised-runs.md) | macOS, Claude Code |
| Borrow the skills only | [Skill library](docs/guides/skills.md) | Node 18+ |

## What is in the box

```text
templates/team/   the team: rules, roles, job board, handoff note
harness/          supervised runs: agents, guard, ledger, profiles
skills/           reusable instructions, grouped by purpose
scripts/  bin/    the sieve command and its tests
docs/             guides, reference, design notes
```

## Honest status

Sieve is alpha. You start each agent yourself, and no AI tool has yet run a full job from start to
finish with the team files. [What is and isn't tested](docs/reference/status.md) says the rest.

## Contributing

The most useful contribution is a good skill: see [CONTRIBUTING.md](CONTRIBUTING.md). Found a
security hole? Please report it [privately](.github/SECURITY.md).

MIT, see [LICENSE](LICENSE).

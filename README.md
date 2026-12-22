# Sieve

A vendor-neutral multi-agent system that starts with the smallest team needed for the job.

[Docs](docs/README.md) · [What works](docs/status.md) · [Security](docs/SECURITY.md) · [Roadmap](NEXT.md)

![npm version](https://img.shields.io/npm/v/sievekit)
![status](https://img.shields.io/badge/status-alpha-orange)
![node](https://img.shields.io/badge/node-%3E%3D18-green)
![license](https://img.shields.io/badge/license-MIT-blue)

Ask one agent for what you want. It recommends the smallest team that can finish the work, keeps the rest off, and makes sure nobody grades their own work.

Two layers share the same model: **the team** is plain files and a single Node script that works in any AI coding tool or bare terminal; **supervised runs** add OS sandboxing, approvals, and guards on top using [Claude Code](https://code.claude.com). It supports five kinds of work: research, ideas, client builds, startup ideas, and sales.

> **Status:** Alpha, supervised use only. You still start each agent yourself. [What is and isn't tested](docs/status.md).

## Highlights

- **Vendor-neutral teams.** `sieve team` drops plain rules, roles, and a zero-dependency job board into any repo. Only `team/models.md` names model vendors.
- **Smallest team first.** Master plan wakes only the roles a request needs. A second team joins only when the first cannot finish without it.
- **Job board instead of chatter.** One small JSON card per job (`node team/board.mjs`). Each job is read back before starting and checked by someone else before closing.
- **Enforced gates for runs.** Supervised Claude Code runs add a macOS sandbox, a fail-closed PreToolUse guard, scoped GitHub pushes for builders, and a hash-chained approval ledger.
- **State on disk.** Jobs and notes are files (`team/jobs/`, `HANDOFF.md`, `~/.sieve/`), so another person or AI can read where you stopped.

## Try it (Node 18+)

```sh
cd your-project
npx github:khoitrn/sieve team     # adds team/, AGENTS.md and HANDOFF.md; keeps your files
node team/board.mjs               # see open jobs
```

Then open the folder in your AI tool and ask for one thing.

## Choose your path

| You want to | Read |
|---|---|
| Set up the team, and learn how it works | [Use the team](docs/team.md) |
| Add sandboxing and approvals (macOS, Claude Code) | [Supervised runs](docs/supervised-runs.md) |
| Use only the skills | [Skill library](docs/skills.md) |

## Contributing and license

See [CONTRIBUTING.md](CONTRIBUTING.md). MIT, see [LICENSE](LICENSE).

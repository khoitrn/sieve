# Sieve

A vendor-neutral multi-agent system that starts with the smallest team needed for the job.

[Docs](docs/README.md) · [Teams](docs/README.md#how-the-teams-work) · [Job board](docs/README.md#one-job-one-card) · [Security](docs/design/runs-security.md) · [Roadmap](NEXT.md) · [npm](https://www.npmjs.com/package/sievekit)

![npm version](https://img.shields.io/npm/v/sievekit)
![status](https://img.shields.io/badge/status-alpha-orange)
![node](https://img.shields.io/badge/node-%3E%3D18-green)
![license](https://img.shields.io/badge/license-MIT-blue)

Ask one agent for what you want. It recommends the smallest team that can finish the work, keeps the rest off, and makes sure nobody grades their own work.

Two layers share the same model: **the team** is plain files and a single Node script that works in any AI coding tool or bare terminal; **supervised runs** add OS sandboxing, approvals, and guards on top using [Claude Code](https://code.claude.com). It supports five kinds of work: research, ideas, client builds, startup ideas, and sales.

> **Status:** Alpha, supervised use only. You still start each agent yourself.

## Highlights

- **Vendor-neutral teams.** `sieve team` drops plain rules, roles, and a zero-dependency job board into any repo. Only `team/models.md` names model vendors.
- **Smallest team first.** Master plan wakes only the roles a request needs. A second team joins only when the first cannot finish without it.
- **Job board instead of chatter.** One small JSON card per job (`node team/board.mjs`). Each job is read back before starting and checked by someone else before closing.
- **Enforced gates for runs.** Supervised Claude Code runs add a macOS sandbox, a fail-closed PreToolUse guard, scoped GitHub pushes for builders, and a hash-chained approval ledger.
- **Resumable from disk.** Everything lives in files (`team/jobs/`, `HANDOFF.md`, or `~/.sieve/`), so any person or AI tool can pick up where you left off.

## Quick start

### Use the team anywhere (Node 18+)

```sh
npx github:khoitrn/sieve team     # adds team/, AGENTS.md, and HANDOFF.md; keeps existing files
node team/board.mjs               # view open jobs in any terminal
```

No tool that reads `AGENTS.md`? Run `node team/board.mjs brief T-1` to print the rules, role, and job as one block to paste into any AI.

### Supervised runs in Claude Code (macOS)

```sh
git clone https://github.com/khoitrn/sieve.git ~/Code/sieve-system
cd ~/Code/sieve-system && npm test && npm link
sieve runs install                            # set up ~/.sieve and the skill plugin
sudo env "PATH=$PATH" sieve install-guards    # once: root-owned guard + managed settings
sieve doctor                                  # verify the installation

sieve new my-idea
cd ~/Projects/my-idea
sieve drill
```

### Standalone skill library only

```sh
npx sievekit init
```

## Documentation

Everything lives in [docs/README.md](docs/README.md):

- [How the teams work & job board](docs/README.md#how-the-teams-work)
- [Model tiers (`team/models.md`)](docs/README.md#small-brain-first)
- [The sales profile](docs/README.md#the-sales-team)
- [Visual architecture & security figures](docs/README.md#visual-overview)
- [Supervised run commands & directory layout](docs/README.md#commands)
- [Standalone skill library](docs/README.md#using-the-skill-library-on-its-own)
- [Threat model & security design](docs/design/runs-security.md)

## Contributing & license

See [CONTRIBUTING.md](CONTRIBUTING.md) for adding skills (draft in `staging/`, check with `sieve validate --strict`) and [NEXT.md](NEXT.md) for upcoming work. Related projects: [sieve-registry](https://github.com/khoitrn/sieve-registry) and [sieve-dashboard](https://github.com/khoitrn/sieve-dashboard).

MIT — see [LICENSE](LICENSE).

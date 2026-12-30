# The skill library

Reusable instructions for coding agents. You can use them without the team or the runs.

[All docs](../README.md)

## Add them to a project

`npx sievekit init` installs the last [release](https://github.com/khoitrn/sieve/releases). `npx github:khoitrn/sieve init` installs the newest code.

Run `npx github:khoitrn/sieve init` in any repo to copy `AGENTS.md`, `sieve.index.json`, `skills/`, and `templates/`, seed `PROGRESS.md` and `HISTORY.jsonl`, and write thin pointer files (`CLAUDE.md`, `GEMINI.md`, `.cursor/rules/sieve.mdc`, `.windsurfrules`, `.github/copilot-instructions.md`).

| Command | What it does |
|---|---|
| `npx github:khoitrn/sieve init [--all\|--offline]` | Install recommended skills (or full catalog) into the current project |
| `sieve list` | List active guardrails and catalog skills |
| `sieve add <name>` / `remove <name>` | Add or remove a skill (`--force` for guardrails) |
| `sieve check [--days N] [--updates]` | Check for stale skills, `PROPOSED.md` / `STALE.md` items, or registry updates |
| `sieve bridge [--detect]` | Rewrite pointer files for coding agents |
| `sieve validate [path...]` | Validate `SKILL.md` files (`--strict` supported) |

## Create a skill

Add a skill at `skills/<category>/<name>/SKILL.md` (categories: `planning`, `testing`, `review`, `debugging`, `verification`, `maintenance`, `research`, `media`) or draft it in `staging/<name>/`, then validate:

```sh
sieve validate --strict skills/<category>/<name>/SKILL.md
```

Run agents pick it up as `sieve:<name>` on next launch. See [CONTRIBUTING.md](../../CONTRIBUTING.md) for details.

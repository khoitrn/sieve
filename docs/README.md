# Sieve Documentation

Complete reference for Sieve's vendor-neutral team layer, supervised Claude Code runs, visual architecture figures, CLI commands, and standalone skill library.

---

## Contents

- [Use the Team Anywhere](#use-the-team-anywhere)
- [How the Teams Work](#how-the-teams-work)
- [One Job, One Card](#one-job-one-card)
- [Small Brain First](#small-brain-first)
- [The Sales Team](#the-sales-team)
- [Visual Overview](#visual-overview)
- [Agent Roles & Security Boundaries](#agent-roles--security-boundaries)
- [Where Things Live](#where-things-live)
- [Commands](#commands)
- [Safety Model](#safety-model)
- [Using the Skill Library on Its Own](#using-the-skill-library-on-its-own)
- [Creating a Skill](#creating-a-skill)
- [Further Reading](#further-reading)

---

## Use the Team Anywhere

You need Node 18 or newer. In any project folder, new or old:

```sh
npx github:khoitrn/sieve team     # adds the team; keeps the files you already have
node team/board.mjs               # see open jobs, in any terminal
```

Then open the folder in your AI tool and ask for one thing. What it adds:

| File | What it is |
|---|---|
| `AGENTS.md` | The one entry point. `CLAUDE.md` and `GEMINI.md` only point to it |
| `team/START.md`, `team/roles/` | The rules, and one short file per role. Add a file to add a role |
| `team/board.mjs`, `team/jobs/` | The job board: one script with no packages, one small file per job |
| `team/models.md` | Which model for which job. The only file that names vendors |
| `HANDOFF.md` | Where the work stands, so another person or AI can take over |

No tool that reads `AGENTS.md`? `node team/board.mjs brief T-1` prints the rules, the role, and the job as one text to paste into any AI.

**What isn't the same everywhere:**

| In Claude Code runs | Everywhere else |
|---|---|
| Hooks block a forbidden command before it runs | The rules ask, and `git config core.hooksPath team/hooks` checks the board at each commit |
| Each role gets its own sandbox and tools | Use your tool's own sandbox and permission settings |
| Approvals go in a ledger that only you write to | Protect `main` on GitHub so a person approves |

**What has been tested.** The setup, the board, and the brief are tested in a plain terminal, in a new folder, and in an existing project. That [Codex](https://learn.chatgpt.com/docs/agent-configuration/agents-md) and [Antigravity](https://antigravity.google/docs/customization-discovery/) read `AGENTS.md` comes from their docs. No AI tool has run a full job this way yet. For Copilot, Cursor, and Windsurf, `sieve bridge` writes pointer files, but it replaces ones you already have.

---

## How the Teams Work

You ask for one thing at one door. Master plan picks the smallest team that can finish it, and everyone else sleeps.

![You ask Master plan for a CRM list. It wakes Sales. Research, Technical and Builder stay asleep.](teams/team.png)

| Who | Their job | What they never do |
|---|---|---|
| Master plan | Picks the team, sets the goal, decides what's next | Do the work itself |
| Research | Finds and checks facts, papers, and who else is building this | Change the plan |
| Sales | Finds buyers, prepares calls, proof, and offers | Contact a customer |
| Technical | Writes the test, judges the raw results | Build it |
| Builder | Writes and runs the code | Grade its own work |
| You | Talk to customers, spend, sign, publish | Carry messages between teams |

A second team joins only if the first can't finish without it. A team you've never used is a recommendation until you say yes. When the job is done, the team stands down.

---

## One Job, One Card

![A job card moves along a belt: ask, say it back, do it, check it, done. One more line is ticked at each stop.](teams/board.png)

Teams share state on a board, one small JSON file per job, instead of passing long messages around.

- **The sender sets the intent:** the goal, the finish line, the limits, and a budget. The owner decides how.
- **The owner says it back** before starting, so a misunderstanding shows up early.
- **Someone else checks it** before it's done: a script if one can decide, otherwise a member who didn't do the work.
- **Little work in progress.** Finish before you start.

```sh
node team/board.mjs new "Find 20 buyers" sales "20 rows with links" "no contact" "1 hour"
node team/board.mjs set T-1 status=working readback="20 buyers, each with a link"
node team/board.mjs set T-1 status=done key_findings+="verified: 19 found" checked_by=skeptic
```

The script refuses a change that breaks a rule, and says what to fix.

---

## Small Brain First

| Job | What it needs |
|---|---|
| Find and sort | Speed and low cost |
| Clear task | Steady work with a clear scope |
| Build across files | Good judgment over many steps |
| Plan, check, safety | The fewest mistakes |
| Truly stuck | The deepest thinking, once |

Two failures move a job up a step. Three clean results mean trying the step below. [`templates/team/models.md`](../templates/team/models.md) has the criteria and the picks for Claude, Codex, and Antigravity. Supervised Claude Code runs use the model set in each role's own file.

| Team | Supervised run roles |
|---|---|
| Master plan | `interviewer` (the drill), `lead` |
| Research | `researcher`, `reader`, `synthesizer` |
| Technical | `verifier` |
| Builder | `builder`, `scanner` |
| Sales | the `sales` profile, which reuses the roles above |

---

## The Sales Team

The `sales` profile covers the first four stages. Agents prepare everything; you run the calls, send the messages, set the price, and sign.

| Stage | Agents make | Moves on when |
|---|---|---|
| Find | A list of companies, each with a reason and a link | the fit and the signal survive a skeptical check |
| Discover | A one-page brief and open questions | the buyer described the problem and agreed to a next step |
| Prove | A one-pager and sample report built from verified results | the buyer agrees what a passed test would show them |
| Close | Scope, price, and follow-ups, as drafts | you have a signed scope |

Find is shared with research. Papers fill an evidence table, buyers and standards fill a needs table, and a match between the two can become a new offer. Details: [`harness/profiles/sales.md`](../harness/profiles/sales.md).

---

## Visual Overview

### Knowledge & Build Loops

Every supervised run starts with `sieve drill` (detecting **research**, **ideas**, **client**, **startup**, or **sales** work) and flows through two loops anchored by **human-only checkpoints**:

![Figure 1: How Sieve Works — Two Loops & Human Gates](figures/sieve-architecture.svg)

- **No agent-to-agent chatter:** Agents communicate strictly through files on disk. Run `sieve next` to see what to do now, or `sieve recall` after a break to get exact `sieve resume` commands.
- **Quarantined untrusted input:** Raw web pages and pasted notes stay quarantined until you explicitly run `sieve promote`.

### Two Ways to Use Sieve

![Figure 3: Two Ways to Use Sieve](figures/two-modes.svg)

---

## Agent Roles & Security Boundaries

In supervised runs, Sieve enforces a **trifecta split** so no single agent can read untrusted web content, access your private context, and execute or push code at the same time:

![Figure 2: Security Boundaries — The Trifecta Split](figures/trifecta-security.svg)

| Role | Purpose | Web | Writes To | Core Skills |
|---|---|---|---|---|
| **interviewer** | `sieve drill` six-field planning & plan freeze | Yes | Run folder (`SPEC`, `PLAN`) | `grill-me`, `writing-plans`, `deterministic-first` |
| **reader** | Turns raw `inbox/` sources into standalone notes | No | `inbox/processed/` | `provenance-notes` |
| **researcher** | Fetches web sources into `inbox/` | Yes | `inbox/` | `source-evaluation` |
| **synthesizer** | Finds agreement, conflict & gaps across library | No | `synthesis.md`, `suggestions.md` | `research-synthesis` |
| **lead** | Assigns approved tasks and tracks status | No | Run status | `slice-and-dispatch`, `run-retro` |
| **builder** | Implements one task test-first & pushes to `origin` | GitHub only | Project repo | `test-driven-development`, `systematic-debugging`, `verification-before-completion` |
| **verifier** | Fresh-context review against `SPEC.md` | No | Review output | `verification-before-completion`, `requesting-code-review`, `open-code-review` |
| **scanner** | Cheap read-only triage and scans | No | None | `code-scan` |

Every `sieve` session loads `skills/` as a session-only Claude Code plugin (`--plugin-dir ~/.sieve/plugin`), exposing skills as `sieve:<name>` without modifying `~/.claude` or your project.

---

## Where Things Live

```text
~/Code/sieve-system               # Sieve itself (this repo)
~/Projects/<my-idea>              # Your project repo (Sieve writes nothing here)
~/.sieve/
  ├── CONTEXT.md                  # Who you are (only interviewer reads this)
  ├── plugin/                     # Session-only skill plugin (rebuilt each launch)
  ├── library/                    # Notes you accepted via `sieve promote`
  └── state/
      ├── ledger.jsonl            # Hash-chained approvals, decisions & trust levels
      └── <project>/runs/<run>/   # inbox/, inbox/processed/, notes/, SPEC.md, PLAN.md
```

---

## Commands

### Vendor-Neutral Team
| Command | What it does |
|---|---|
| `sieve team` / `npx github:khoitrn/sieve team` | Add `team/`, `AGENTS.md`, and `HANDOFF.md` to the current project without overwriting existing files |
| `sieve board` / `node team/board.mjs` | View open jobs, create/update job cards, or print a pasteable brief (`brief T-1`) |

### Daily Run Loop (Claude Code)
| Command | What it does |
|---|---|
| `sieve drill [profile]` | Start the interviewer (`research`, `ideas`, `client`, `startup`, `sales` or auto-detect) |
| `sieve next` | Inspect disk state and print the next step (`collect`, `note`, `promote`, `synthesize`, `suggest`, `decide`) |
| `sieve agent <role>` | Launch a worker (`reader`, `researcher`, `synthesizer`, `builder`, `verifier`, `lead`, `scanner`) |
| `sieve recall [--all]` | Show active runs, pickup notes, and exact `sieve resume` commands |
| `sieve resume <id> --role <r>` | Reopen a previous agent session with Sieve attached |

### Human-Only Gates & Setup
| Command | What it does |
|---|---|
| `sieve promote <note> <col>` | Move a reviewed note from `inbox/processed/` into `~/.sieve/library/` |
| `sieve approve <run-id>` | Approve the frozen `SPEC.md` + `PLAN.md` (`--check` verifies) |
| `sieve decide "<choice>"` | Record a run decision in the hash-chained ledger |
| `sieve share [name]` | Create a **private** GitHub repo and push (refuses `--public` and secrets) |
| `sieve trust [guarded\|owner]` | View or set per-project builder trust level (`owner` drops the command allowlist inside sandbox) |
| `sieve new <name>` / `context` | Create a separate project repo in `~/Projects/` or edit its `~/.sieve` context |
| `sieve library [col]` / `ledger` | Browse promoted notes or verify the ledger chain |
| `--client <name>` | Run any command inside an isolated client home with web access off |
| `sieve runs install` | Create `~/.sieve` and build the session-only skill plugin |
| `sudo env "PATH=$PATH" sieve install-guards` | Install the root-owned PreToolUse guard and Claude Code managed settings (once) |
| `sieve doctor` | Verify guard probes, sandbox, ledger, skill plugin, and Claude Code |

---

## Safety Model

- **OS Sandbox:** Every supervised run role runs inside a macOS sandbox with no unsandboxed fallback. Only `builder` can reach `github.com`.
- **PreToolUse Guard:** Fails closed with per-role write scopes and command rules, printing `Instead: ...` on every block. `gh`, `curl`, `sudo`, and `claude` are blocked for agents.
- **Scoped Builder Push:** `builder` may commit and `git push` to the project's existing GitHub `origin` (including `main`), but cannot force-push, delete, change remotes, or edit `.git/config` or hooks.
- **Tamper-Evident Ledger:** `approve`, `decide`, and `trust` write to a hash-chained `ledger.jsonl` verified end-to-end.

Full threat model and open items: [design/runs-security.md](design/runs-security.md).

---

## Using the Skill Library on Its Own

Run `npx sievekit init` in any repo to copy `AGENTS.md`, `sieve.index.json`, `skills/`, and `templates/`, seed `PROGRESS.md` and `HISTORY.jsonl`, and write thin pointer files (`CLAUDE.md`, `GEMINI.md`, `.cursor/rules/sieve.mdc`, `.windsurfrules`, `.github/copilot-instructions.md`).

| Command | What it does |
|---|---|
| `npx sievekit init [--all\|--offline]` | Install recommended skills (or full catalog) into the current project |
| `sieve list` | List active guardrails and catalog skills |
| `sieve add <name>` / `remove <name>` | Add or remove a skill (`--force` for guardrails) |
| `sieve check [--days N] [--updates]` | Check for stale skills, `PROPOSED.md` / `STALE.md` items, or registry updates |
| `sieve bridge [--detect]` | Rewrite pointer files for coding agents |
| `sieve validate [path...]` | Validate `SKILL.md` files (`--strict` supported) |

---

## Creating a Skill

Add a skill at `skills/<category>/<name>/SKILL.md` (categories: `planning`, `testing`, `review`, `debugging`, `verification`, `maintenance`, `research`) or draft it in `staging/<name>/`, then validate:

```sh
sieve validate --strict skills/<category>/<name>/SKILL.md
```

Run agents pick it up as `sieve:<name>` on next launch. See [../CONTRIBUTING.md](../CONTRIBUTING.md) for details.

---

## Further Reading

- [Roadmap (NEXT.md)](../NEXT.md)
- [Runs Security & Threat Model](design/runs-security.md)
- [Runs Design](design/runs.md)
- [Pain-Points Research](research/pain-points-2026-12.md)
- [sieve-registry](https://github.com/khoitrn/sieve-registry) — skill recommendation API
- [sieve-dashboard](https://github.com/khoitrn/sieve-dashboard) — browser UI for active Sieve skills

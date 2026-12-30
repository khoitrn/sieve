# Supervised runs in Claude Code

Adds a sandbox, a guard, approvals and a record of decisions on top of the team. It is alpha: watch it while it works.

[All docs](../README.md)

## Before you start

- macOS
- Node 18 or newer, and git
- [Claude Code](https://code.claude.com), signed in
- [GitHub CLI](https://cli.github.com), only for `sieve share`

## Install

```sh
git clone https://github.com/khoitrn/sieve.git ~/Code/sieve-system
cd ~/Code/sieve-system && npm test && npm link
sieve runs install                            # set up ~/.sieve and the skill plugin
sudo env "PATH=$PATH" sieve install-guards    # once: root-owned guard and managed settings
sieve doctor                                  # every line should say ok
```

**Read this first.** `install-guards` changes every Claude Code session on your Mac: hooks you or a project defined stop running, and bypass mode is off. After updating Sieve, run it again.

## Your first run

```sh
sieve new my-idea
cd ~/Projects/my-idea
sieve drill                 # plan it with the interviewer
sieve approve <run-id>      # you approve the frozen plan
sieve agent builder         # a worker carries it out
sieve next                  # at any time: what to do now
sieve recall                # after a break: where everything stands
```

## Roles and what each may do

In supervised runs, Sieve applies a **trifecta split** so no single agent can read untrusted web content, access your private context, and execute or push code at the same time:

![Figure 2: Security Boundaries — The Trifecta Split](../images/trifecta-security.svg)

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

Each worker is handed only the skills on the `skills:` line of its role file in `harness/agents/`, as a session-only Claude Code plugin (`--plugin-dir ~/.sieve/plugin/<role>`). They show up as `sieve:<name>`, and nothing is written to `~/.claude` or your project. To change what a role carries, edit that line and approve the plan again.

## Commands

### Daily Run Loop (Claude Code)
| Command | What it does |
|---|---|
| `sieve drill [profile]` | Start the interviewer (`research`, `ideas`, `client`, `startup`, `sales`, `media` or auto-detect) |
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
| `sieve runs install` | Create `~/.sieve` and build the session-only skill set for each role |
| `sudo env "PATH=$PATH" sieve install-guards` | Install the root-owned PreToolUse guard and Claude Code managed settings (once) |
| `sieve doctor` | Verify guard probes, sandbox, ledger, skill plugin, and Claude Code |

## Where things live

```text
~/Code/sieve-system               # Sieve itself (this repo)
~/Projects/<my-idea>              # Your project repo (Sieve writes nothing here)
~/.sieve/
  ├── CONTEXT.md                  # Who you are (only interviewer reads this)
  ├── plugin/                     # One skill set per role (rebuilt each launch)
  ├── library/                    # Notes you accepted via `sieve promote`
  └── state/
      ├── ledger.jsonl            # Hash-chained approvals, decisions & trust levels
      └── <project>/runs/<run>/   # inbox/, inbox/processed/, notes/, SPEC.md, PLAN.md
```

## Safety model

- **OS Sandbox:** Every supervised run role runs inside a macOS sandbox with no unsandboxed fallback. Only `builder` can reach `github.com`.
- **PreToolUse Guard:** Fails closed with per-role write scopes and command rules, printing `Instead: ...` on every block. `gh`, `curl`, `sudo`, and `claude` are blocked for agents.
- **Scoped Builder Push:** `builder` may commit and `git push` to the project's existing GitHub `origin` (including `main`), but cannot force-push, delete, change remotes, or edit `.git/config` or hooks.
- **Tamper-Evident Ledger:** `approve`, `decide`, and `trust` write to a hash-chained `ledger.jsonl` verified end-to-end.

Full threat model and open items: [design/runs-security.md](../design/runs-security.md).

## How it fits together

### Knowledge & Build Loops

Every supervised run starts with `sieve drill` (detecting **research**, **ideas**, **client**, **startup**, **sales**, or **media** work) and flows through two loops anchored by **human-only checkpoints**:

![Figure 1: How Sieve Works — Two Loops & Human Gates](../images/sieve-architecture.svg)

- **No agent-to-agent chatter:** Agents communicate strictly through files on disk. Run `sieve next` to see what to do now, or `sieve recall` after a break to get exact `sieve resume` commands.
- **Quarantined untrusted input:** Raw web pages and pasted notes stay quarantined until you explicitly run `sieve promote`.

### Two Ways to Use Sieve

![Figure 3: Two Ways to Use Sieve](../images/two-modes.svg)

## Turn the guard off

This removes what `install-guards` added. Your runs and notes in `~/.sieve` stay.

```sh
cat "/Library/Application Support/ClaudeCode/managed-settings.json"   # check it is Sieve's
sudo rm "/Library/Application Support/ClaudeCode/managed-settings.json"
sudo rm -r "/Library/Application Support/Sieve"
```

## If something goes wrong

| What you see | What to do |
|---|---|
| `Sieve guard blocked this` | Read the `Instead:` line under it |
| Your own Claude Code hooks stopped running | Expected after `install-guards`; see "Turn the guard off" |
| `sieve doctor` says a hash does not match | Run `install-guards` again after checking what changed |
| `install-guards` says the settings file already exists | Another tool wrote it. Merge by hand, see [the security design](../design/runs-security.md) |

# Sieve

Sieve is a personal multi-agent system for Claude Code, run inside the [herdr](https://herdr.dev) terminal, with a built-in skill library that every agent uses.

You talk an idea through with a planning agent first. It freezes a plan, you approve it, and worker agents (reader, researcher, synthesizer, builder, verifier) each work in their own herdr pane, following Sieve's skills: grill-me for planning, test-first for building, verification before anything is called done. Everything they produce is a file under `~/.sieve`, so you can close herdr, come back days later and pick up where you stopped.

It's built for five kinds of work and works out which one you mean from the conversation: deep research, new ideas, client builds, startup ideas and sales. They can mix.

![npm version](https://img.shields.io/npm/v/sievekit)
![status](https://img.shields.io/badge/status-alpha-orange)
![node](https://img.shields.io/badge/node-%3E%3D18-green)
![license](https://img.shields.io/badge/license-MIT-blue)

**Status.** Supervised use only. You open each agent pane yourself; nothing yet starts agents or passes work between them on its own (that dispatcher is the next piece). Don't leave runs unattended.

## Contents

- [Quick start](#quick-start)
- [Working in herdr](#working-in-herdr)
- [How agents use the skill library](#how-agents-use-the-skill-library)
- [Projects stay separate](#projects-stay-separate)
- [Run commands](#run-commands)
- [Safety](#safety)
- [Using the skill library on its own](#using-the-skill-library-on-its-own)
- [What is inside](#what-is-inside)
- [Creating a skill](#creating-a-skill)
- [Related projects](#related-projects)

## Quick start

You need macOS, Node 18+, git, [Claude Code](https://code.claude.com) and, ideally, herdr. On Linux the run commands work, but `install-guards` only knows macOS paths so far, so runs there go without the root-owned guard; Windows is not supported. What is planned next: `NEXT.md`.

```sh
git clone https://github.com/khoitrn/sieve.git ~/Code/sieve-system
cd ~/Code/sieve-system && npm test && npm link
sieve runs install                            # creates ~/.sieve and builds the skill plugin
sudo env "PATH=$PATH" sieve install-guards    # once: root-owned guard + Claude Code managed settings
sieve doctor                                  # every line should say ok
```

Then start a project:

```sh
sieve new my-idea
cd ~/Projects/my-idea
sieve context        # optional: this project's goal, constraints, decisions
sieve drill          # talk it through
```

Update later with `cd ~/Code/sieve-system && git pull`.

## Working in herdr

One herdr workspace per project. The left pane is yours; open a pane on the right for each agent the run needs. Agents never talk to each other directly: they read and write files in the run folder, and you move work forward.

```
herdr workspace: my-idea
+------------------------------------+-------------------------------------+
| YOU  (plain shell)                 | sieve agent reader      (Sonnet)    |
|                                    |   reads   run/inbox/*               |
|  sieve new my-idea                 |   writes  inbox/processed/ (notes)  |
|  cd ~/Projects/my-idea             |   no web, no library, no shell      |
|  sieve drill        <- talk first  +-------------------------------------+
|    paste papers, notes, links      | sieve agent researcher  (Sonnet)    |
|  sieve next         <- what now?   |   web search + fetch                |
|  sieve promote ...  <- accept note |   writes  inbox/ (new sources)      |
|  sieve approve ...  <- ok the plan |   cannot read library or context    |
|  sieve decide  ...  <- choose      +-------------------------------------+
|  sieve recall       <- after a     | sieve agent synthesizer (Opus)      |
|                        break       |   reads   ~/.sieve/library          |
|  only you can run promote,         |   writes  synthesis.md,             |
|  approve, decide and share         |           suggestions.md            |
|                                    +-------------------------------------+
|                                    | sieve agent builder     (Sonnet)    |
|                                    |   only after approve; uses sieve:   |
|                                    |   TDD, debugging, verification      |
|                                    |   writes  ~/Projects/my-idea only   |
|                                    |   commits, pushes to origin; no web |
+------------------------------------+-------------------------------------+
```

How one run moves (every arrow is a file on disk, so `sieve recall` can rebuild it):

```
 you paste           reader            you review           synthesizer
 sources      --->   one note   --->   sieve promote  --->  synthesis.md   --->  you
 inbox/              per source        (accept / skip)      suggestions.md       sieve decide
                     inbox/processed/  ~/.sieve/library                           ledger
                       ^
                       | researcher adds sources to inbox/ when the drill asks for more

 plan path:  drill -> SPEC.md + PLAN.md + tasks.json -> you: sieve approve -> builder -> verifier
```

Where things live:

```
~/Code/sieve-system      the tool (this repo)              you update it with git pull
~/Projects/my-idea       your project, its own git repo    Sieve writes nothing here
~/.sieve/CONTEXT.md      who you are; only the drill reads it
~/.sieve/plugin/         the skill library, rebuilt from this repo at every agent launch
~/.sieve/library/        notes you accepted with sieve promote
~/.sieve/state/<project>/CONTEXT.md        this project's context (sieve context)
~/.sieve/state/<project>/runs/<run>/       inbox/  inbox/processed/  notes/  SPEC.md  PLAN.md
                                           (notes/ = the drill's own pickup and decisions)
~/.sieve/state/ledger.jsonl                approvals and decisions, hash-chained
```

- **Start with `sieve drill`**, not plain `claude`. The `sieve` commands launch Claude Code with each role's instructions, the skill library, the sandbox and the guard. Plain `claude` is fine for ordinary work, including work on Sieve itself.
- **Paste sources into the drill** (papers, transcripts, notes). They're saved one file per source to the run's `inbox/`. The reader turns each into a note in your note format (for example a Capacities notes skill you installed) in `inbox/processed/`. You review them, accept the good ones with `sieve promote`, and copy them into Capacities yourself.
- **`sieve next`** tells you the next step from what's on disk. **`sieve recall`** after closing herdr shows every run, its notes, the drill's pickup notes and the exact `sieve resume` line for each pane.
- **Only you** can run `approve`, `decide`, `promote` and `share`. They need a real keyboard, and the guard refuses them from any agent.
- Agents never touch herdr itself: the guard blocks the `herdr` command and Sieve removes herdr's socket path from every agent's environment.

## How agents use the skill library

Every `sieve drill`, `sieve agent` and `sieve resume` session loads the library as a session-only Claude Code plugin named `sieve` (via `--plugin-dir`). Skills appear to agents as `sieve:<name>`. Nothing is installed into `~/.claude` or into your project, and agents can read the plugin but not change it.

| Role | Skills it is told to use |
|---|---|
| interviewer (drill) | `sieve:grill-me` for the six-field drill; `sieve:writing-plans` and `sieve:deterministic-first` (Guarantees table) when freezing the plan |
| builder | `sieve:test-driven-development`, `sieve:systematic-debugging`, `sieve:verification-before-completion`, `sieve:deterministic-first` for corrections and workarounds |
| verifier | `sieve:verification-before-completion`, `sieve:requesting-code-review` |
| reader | your own notes skill, if installed (for example `capacities-notes`) |
| any role | any other `sieve:` skill or skill you installed yourself, when the task calls for it |

The library in this repo: planning (`grill-me`, `acknowledge-project`, `writing-plans`, `deterministic-first`), testing (`test-driven-development`), review (`requesting-code-review`, `open-code-review`), debugging (`systematic-debugging`), verification (`verification-before-completion`), maintenance (`skill-stocktake`). Add a skill under `skills/` and every agent gets it at its next launch.

## Projects stay separate

Your projects are their own git repos under `~/Projects` (`sieve new <name>`, or set `SIEVE_PROJECTS`). Run commands write nothing into them and refuse to start with a project inside Sieve (a checkout, the package or `~/.sieve`), so any project can be published or cloned on its own. Run projects don't need `sieve init`; the agents already get the skills.

- `sieve context` gives each project its own context file, kept in `~/.sieve`.
- `sieve share` (you only) creates a **private** GitHub repo for a project and pushes it. It refuses `--public`, refuses committed secrets such as `.env` or `.claude/settings.local.json`, and checks with GitHub that the repo really is private.
- Client work runs in its own home (`--client <name>`) with web access off.

## Run commands

| Command | What it does |
|---|---|
| `runs install` | Create `~/.sieve` and build the skill plugin (agents are passed per session, never linked globally) |
| `install-guards` | (sudo, once) Root-own the guard and write Claude Code managed settings |
| `doctor` | Run the guard bypass probes and check the ledger, sandbox, skill plugin, Claude Code and herdr |
| `new <name>` | Create a project outside Sieve: `~/Projects/<name>` as an empty git repo |
| `context [--show]` | This project's own context file, created from a template |
| `drill [profile]` | Talk first with the interviewer (it can write only to the run folder); detects the profile (research, ideas, client, startup, sales) or takes a hint |
| `next` | What the run should do next: collect, note, promote, synthesize, suggest or decide |
| `agent <role>` | Open a worker (reader, researcher, synthesizer, builder, verifier, lead, scanner) |
| `promote <note> <collection>` | (you only) Move a reviewed note into the library |
| `approve <run-id>` | (you only) Approve the frozen plan; `--check <run-id>` verifies an approval |
| `decide "<choice>"` | (you only) Record the decision for the current run in the ledger |
| `share [name]` | (you only) Private GitHub repo for this project; `--invite a,b`, `--owner org` |
| `recall [--all]` | Where every run stands, its notes, and resume commands |
| `resume <session-id> --role <role>` | Reopen an agent session with Sieve attached |
| `library [collection]` | List note collections, or the notes in one |
| `where` / `new-run` | Show or create this project's run folder |
| `profiles` | Where the profile definitions live |
| `ledger [head]` | Verify the ledger chain, or print its head to keep somewhere safe |
| `--client <name>` | With any run command: use that client's isolated home |

Every run follows one knowledge loop: sources go into the inbox, the reader turns each into a note, you promote the ones you trust, the synthesizer finds agreement, conflict and gaps, suggests next moves, and you decide. See `harness/LOOP.md` and `harness/profiles/`.

## Safety

- **Approvals you can check.** Approval covers a manifest of the plan, every agent definition and the Sieve version, recorded in a hash-chained ledger that only you write to and that is verified end to end.
- **A guard on every tool call.** It fails closed, with a per-role allowlist of shell commands (one plain command per call) and per-role write scopes. `gh`, `curl`, `sudo`, `herdr` and `claude` are refused for agents.
- **Builders push, with limits.** A builder may commit and run `git push` (or `git push [-u] origin <branch>`), `main` included, so finished work reaches GitHub without you. It may only push to the project's existing `origin`, which must be a GitHub repo; force-pushes, deletes, `--mirror`, tags and refspec tricks are refused; and builders can't change remotes, `.git/config` or git hooks. Other roles can't push. Protect `main` on GitHub (Settings, then Branches) if you want a review step there.
- **You choose how much a builder owns.** The first `sieve drill` in a project asks you (guarded or owner) before the interviewer starts. `sieve trust` shows the level; `sieve trust owner` (typed by you) lets the builder run any command inside its sandbox, pipes, deletes and push flags included, with no prompts. Credentials, force-pushes, approvals and Sieve's own state stay off at every level. Every block says what to do instead.
- **The OS sandbox for every role**, with no unsandboxed fallback. Only the builder's sandbox reaches `github.com`.
- **Untrusted input kept apart.** Agents that read outside content (reader, researcher, scanner) cannot also read your library, your context or the project context, and new notes stay quarantined until you promote them.

Threat model, what is enforced and what is still open: `docs/design/runs-security.md`.

## Using the skill library on its own

The same skills also work without the multi-agent layer, in any project and with almost any coding agent (Claude Code, Codex, Cursor, Copilot, Gemini CLI and others). This mode writes files into the project: an `AGENTS.md` protocol, the chosen skills and one-line pointer files for tools that need their own filename.

```sh
npx sievekit init            # two questions, then registry-recommended skills
npx sievekit init --all      # or the full bundled catalog, no prompts, no network
```

What lands in the project:

```
Installing Sieve (full catalog) into your-project/

copy  AGENTS.md
copy  sieve.index.json
copy  skills
copy  templates
seed  PROGRESS.md
seed  HISTORY.jsonl
seed  PROPOSED.md
seed  STALE.md
seed  staging/README.md

write CLAUDE.md  (Claude Code)
write GEMINI.md  (Gemini CLI)
write .github/copilot-instructions.md  (GitHub Copilot)
write .cursor/rules/sieve.mdc  (Cursor)
write .windsurfrules  (Windsurf)

5 bridge file(s) written. AGENTS.md remains the source of truth.

Sieve is ready in your-project/.
Open your coding agent there and describe what you want to build.
```

`AGENTS.md` is the one real copy of the rules; `CLAUDE.md`, `GEMINI.md` and the rest just point at it. Guardrails (test-first, code review, verification before done) are always on, and individual skills load only when a task needs them, so the agent isn't rereading one giant file every time.

| Command | What it does |
|---|---|
| `init [--all\|--offline] [--detect-stack]` | Set up the current project: interview + recommended skills, or the full catalog |
| `list` | Skills installed in this project, guardrails vs catalog |
| `add <name> [--force]` / `remove <name> [--force]` | Pull one more skill from the registry, or drop one (`--force` for guardrails) |
| `check [--days N] [--updates]` | Stale skills and pending growth-loop items; `--updates` diffs versions against the registry |
| `bridge [--detect]` | (Re)write pointer files for agents that don't read `AGENTS.md` |
| `validate [path...]` | Validate `SKILL.md` files |

Use this mode for projects you work on alone or with friends who don't use Sieve runs. Don't run it in a run project unless you want those files committed there.

The optional [sieve-dashboard](https://github.com/khoitrn/sieve-dashboard) shows which skills a public repo has active, with usage evidence from its `HISTORY.jsonl`.

## What is inside

- `harness/`: the multi-agent layer
  - `agents/`: one file per role
  - `profiles/`: research, ideas, client, startup, sales
  - `LOOP.md`, `PLATFORM.md`: the knowledge loop and platform rules every agent gets
  - `guard.mjs`: the PreToolUse guard
  - `core.mjs`: ledger, manifest, project identity
  - `handoff.mjs`: writes resume lines when a session ends
  - `install-guards.sh`
- `scripts/runs.mjs`: every run command; `scripts/test-runs.mjs`: its self-tests.
- `skills/<category>/<name>/SKILL.md`: the skill library, used by run agents and by `init`.
- `AGENTS.md`, `sieve.index.json`, `templates/`: the protocol and catalog for single-project mode, plus note, context and design templates.
- `bin/cli.js`: the `sieve` / `npx sievekit` entry point; `scripts/*.mjs`: one script per skill-library command.
- `docs/design/`: design and security notes. `PROGRESS.md`, `HISTORY.jsonl`: continuity log.

## Creating a skill

Put it at `skills/<category>/<name>/SKILL.md` (or draft it in `staging/<name>/` first) with `name` and `description` frontmatter; the description is what makes an agent pick it. Keep the body under 500 lines and push detail into `references/`. Validate it:

```sh
sieve validate skills/<category>/<name>/SKILL.md
```

Run agents see it as `sieve:<name>` the next time they start. To make a role always use it, name it in that role's file in `harness/agents/`. That changes the manifest, so plans approved before the change need approving again.

## Related projects

- **[sieve-registry](https://github.com/khoitrn/sieve-registry)**: the API `init`, `add` and `check --updates` use for skill recommendations.
- **[sieve-dashboard](https://github.com/khoitrn/sieve-dashboard)**: a self-hosted browser UI over the registry.

## Contributing

Drop a skill in `staging/`, validate it, and move it into `skills/` once it passes. See `CONTRIBUTING.md`.

## License

MIT

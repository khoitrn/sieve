# Sieve

Sieve is a personal multi-agent system. You tell one agent what you want, and it recommends the smallest team that can finish the job. Everyone else stays off, and nobody grades their own work.

It has two layers. **The team** is plain files and one script, so it works in any AI coding tool or a bare terminal. **Supervised runs** add sandboxing, approvals and guards on top, and need [Claude Code](https://code.claude.com).

It handles five kinds of work and works out which one you mean from the conversation: deep research, new ideas, client builds, startup ideas and sales. They can mix.

![npm version](https://img.shields.io/npm/v/sievekit)
![status](https://img.shields.io/badge/status-alpha-orange)
![node](https://img.shields.io/badge/node-%3E%3D18-green)
![license](https://img.shields.io/badge/license-MIT-blue)

**Status.** Alpha, supervised use only. You still start each agent yourself, so don't leave runs unattended.

## Contents

- [Use it anywhere](#use-it-anywhere)
- [How the teams work](#how-the-teams-work)
- [The sales team](#the-sales-team)
- [Quick start: supervised runs in Claude Code](#quick-start-supervised-runs-in-claude-code)
- [How a run works](#how-a-run-works)
- [How agents use the skill library](#how-agents-use-the-skill-library)
- [Projects stay separate](#projects-stay-separate)
- [Run commands](#run-commands)
- [Safety](#safety)
- [Using the skill library on its own](#using-the-skill-library-on-its-own)
- [What is inside](#what-is-inside)
- [Creating a skill](#creating-a-skill)
- [Related projects](#related-projects)

## Use it anywhere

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

No tool that reads `AGENTS.md`? `node team/board.mjs brief T-1` prints the rules, the role and the job as one text to paste into any AI.

**What isn't the same everywhere**

| In Claude Code runs | Everywhere else |
|---|---|
| Hooks block a forbidden command before it runs | The rules ask, and `git config core.hooksPath team/hooks` checks the board at each commit |
| Each role gets its own sandbox and tools | Use your tool's own sandbox and permission settings |
| Approvals go in a ledger that only you write to | Protect `main` on GitHub so a person approves |

**What has been tested.** The setup, the board and the brief are tested in a plain terminal, in a new folder and in an existing project. That [Codex](https://learn.chatgpt.com/docs/agent-configuration/agents-md) and [Antigravity](https://antigravity.google/docs/customization-discovery/) read `AGENTS.md` comes from their docs. No AI tool has run a full job this way yet. For Copilot, Cursor and Windsurf, `sieve bridge` writes pointer files, but it replaces ones you already have.

## How the teams work

You ask for one thing at one door. Master plan picks the smallest team that can finish it, and everyone else sleeps.

![You ask Master plan for a CRM list. It wakes Sales. Research, Technical and Builder stay asleep.](docs/teams/team.png)

| Who | Their job | What they never do |
|---|---|---|
| Master plan | Picks the team, sets the goal, decides what's next | Do the work itself |
| Research | Finds and checks facts, papers and who else is building this | Change the plan |
| Sales | Finds buyers, prepares calls, proof and offers | Contact a customer |
| Technical | Writes the test, judges the raw results | Build it |
| Builder | Writes and runs the code | Grade its own work |
| You | Talk to customers, spend, sign, publish | Carry messages between teams |

A second team joins only if the first can't finish without it. A team you've never used is a recommendation until you say yes. When the job is done, the team stands down.

### One job, one card

![A job card moves along a belt: ask, say it back, do it, check it, done. One more line is ticked at each stop.](docs/teams/board.png)

Teams share state on a board, one small JSON file per job, instead of passing long messages around.

- **The sender sets the intent:** the goal, the finish line, the limits and a budget. The owner decides how.
- **The owner says it back** before starting, so a misunderstanding shows up early.
- **Someone else checks it** before it's done: a script if one can decide, otherwise a member who didn't do the work.
- **Little work in progress.** Finish before you start.

```sh
node team/board.mjs new "Find 20 buyers" sales "20 rows with links" "no contact" "1 hour"
node team/board.mjs set T-1 status=working readback="20 buyers, each with a link"
node team/board.mjs set T-1 status=done key_findings+="verified: 19 found" checked_by=skeptic
```

The script refuses a change that breaks a rule, and says what to fix.

### Small brain first

| Job | What it needs |
|---|---|
| Find and sort | Speed and low cost |
| Clear task | Steady work with a clear scope |
| Build across files | Good judgment over many steps |
| Plan, check, safety | The fewest mistakes |
| Truly stuck | The deepest thinking, once |

Two failures move a job up a step. Three clean results mean trying the step below. [`team/models.md`](templates/team/models.md) has the criteria and the picks for Claude, Codex and Antigravity. The Claude Code runs below use the model set in each role's own file.

In supervised Claude Code runs, the same jobs are split into finer roles:

| Team | Run roles |
|---|---|
| Master plan | interviewer (the drill), lead |
| Research | researcher, reader, synthesizer |
| Technical | verifier |
| Builder | builder, scanner |
| Sales | the `sales` profile, which reuses the roles above |

## The sales team

The sales profile covers the first four stages. Agents prepare everything; you run the calls, send the messages, set the price and sign.

| Stage | Agents make | Moves on when |
|---|---|---|
| Find | A list of companies, each with a reason and a link | the fit and the signal survive a skeptical check |
| Discover | A one-page brief and open questions | the buyer described the problem and agreed to a next step |
| Prove | A one-pager and sample report built from verified results | the buyer agrees what a passed test would show them |
| Close | Scope, price and follow-ups, as drafts | you have a signed scope |

Find is shared with research. Papers fill an evidence table, buyers and standards fill a needs table, and a match between the two can become a new offer. Details: `harness/profiles/sales.md`.

## Quick start: supervised runs in Claude Code

You need macOS, Node 18+, git and [Claude Code](https://code.claude.com). On Linux the run commands work, but `install-guards` only knows macOS paths so far, so runs there go without the root-owned guard; Windows is not supported. What is planned next: `NEXT.md`.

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

## How a run works

This is the half that runs on your machine, in any terminal. Start with the drill, then open one more terminal for each agent the run needs. These agents don't talk to each other: they read and write files in the run folder, and you move the work forward.

| Agent | Model | Reads | Writes | Limits |
|---|---|---|---|---|
| `sieve drill` | Opus | your context and this run | the run's plan and inbox | never carries out the plan |
| `sieve agent researcher` | Sonnet | the web | new sources in `inbox/` | can't read your library or context |
| `sieve agent reader` | Sonnet | `inbox/` | one note per source | no web, no shell |
| `sieve agent synthesizer` | Opus | notes you accepted | `synthesis.md`, `suggestions.md` | no web |
| `sieve agent builder` | Sonnet | the approved plan | your project, then pushes | only after you approve; no web |
| `sieve agent verifier` | Opus | the plan and the result | its verdict | never edits |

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
- **`sieve next`** tells you the next step from what's on disk. **`sieve recall`** after a break shows every run, its notes, the drill's pickup notes and the exact `sieve resume` line for each agent.
- **Only you** can run `approve`, `decide`, `promote` and `share`. They need a real keyboard, and the guard refuses them from any agent.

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
| `doctor` | Run the guard bypass probes and check the ledger, sandbox, skill plugin, and Claude Code |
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
- **A guard on every tool call.** It fails closed, with a per-role allowlist of shell commands (one plain command per call) and per-role write scopes. `gh`, `curl`, `sudo` and `claude` are refused for agents.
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
- `templates/team/`: what `sieve team` puts in a project; `scripts/test-team.mjs` tests it. `docs/teams/`: the diagrams.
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

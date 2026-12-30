# Use the team in any AI tool

Plain files and one Node script. This is the easiest way to start, and it needs no macOS or Claude Code.

[All docs](../README.md)

## Set it up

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

To check the board at every commit, run `git config core.hooksPath team/hooks` in your project.

`sieve bridge` writes pointer files for Copilot, Cursor and Windsurf, but it replaces ones you already have.

## How the teams work

You ask for one thing at one door. Master plan picks the smallest team that can finish it, and everyone else sleeps.

![You ask Master plan for a CRM list. It wakes Sales. Research, Technical and Builder stay asleep.](../images/smallest-team.png)

| Who | Their job | What they never do |
|---|---|---|
| Master plan | Picks the team, sets the goal, decides what's next | Do the work itself |
| Research | Finds and checks facts, papers, and who else is building this | Change the plan |
| Sales | Finds buyers, prepares calls, proof, and offers | Contact a customer |
| Media | Plans, scripts, reviews and edits short videos, and coaches you on camera | Post for you |
| Technical | Writes the test, judges the raw results | Build it |
| Builder | Writes and runs the code | Grade its own work |
| You | Talk to customers, spend, sign, publish | Carry messages between teams |

A second team joins only if the first can't finish without it. A team you've never used is a recommendation until you say yes. When the job is done, the team stands down.

## One job, one card

![A job card moves along a belt: ask, say it back, do it, check it, done. One more line is ticked at each stop.](../images/job-card.png)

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

The script refuses a change that breaks a rule, and says what to fix. Once work starts, the goal and the finish line are locked: to change them, stop the job and open a new one. In a git project it also notices when they were edited by hand since the last commit.

`node team/board.mjs` also tells you about two things that otherwise fail quietly: the commit check is off in this copy (git doesn't carry that setting to a new clone), and `HANDOFF.md` is 10 or more commits old.

## Handing over

Write what you finished, what is half done and the next step in `HANDOFF.md`, then commit it. The next person or AI reads it first. Nothing saves it for you yet, so update it after every finished step.

## Which model for which job

| Job | What it needs |
|---|---|
| Find and sort | Speed and low cost |
| Clear task | Steady work with a clear scope |
| Build across files | Good judgment over many steps |
| Plan, check, safety | The fewest mistakes |
| Truly stuck | The deepest thinking, once |

Two failures move a job up a step. Three clean results mean trying the step below. [`templates/team/models.md`](../../templates/team/models.md) has the criteria and the picks for Claude, Codex, and Antigravity. Supervised Claude Code runs use the model set in each role's own file.

| Team | Supervised run roles |
|---|---|
| Master plan | `interviewer` (the drill), `lead` |
| Research | `researcher`, `reader`, `synthesizer` |
| Technical | `verifier` |
| Builder | `builder`, `scanner` |
| Sales | the `sales` profile, which reuses the roles above. `sieve team` installs the same file as `team/roles/sales.md` |
| Media | the `media` profile, installed the same way as `team/roles/media.md` |

## The sales team

The `sales` profile is the go-to-market (GTM) team. It covers the first four stages. Agents prepare everything; you run the calls, send the messages, set the price, and sign.

| Stage | Agents make | Moves on when |
|---|---|---|
| Find | A list of companies, each with a reason and a link | the fit and the signal survive a skeptical check |
| Discover | A one-page brief before the call; a call record and a result after it | the buyer described a real case, what it cost or what they did about it, and agreed to a dated next step |
| Prove | A one-pager and sample report built from verified results | the buyer agrees what a passed test would show them |
| Close | Scope, price, and follow-ups, as drafts | you have a signed scope |

Companies are ranked on fit, signal (what changed and for how long) and ability to act. Every call note and email draft opens with one "Why them" line for you, with its link; it blocks nothing. After a discovery call, the result is move on, go back, stop, or a different problem, and you decide. When deals stall, ask for a pipeline check: it names the stage where good-fit companies stop, what to pause, and up to three small tests.

Find is shared with research. Papers fill an evidence table, buyers and standards fill a needs table, and a match between the two can become a new offer. Details: [`harness/profiles/sales.md`](../../harness/profiles/sales.md).

## The media team

The `media` profile turns real work into short videos. It has a scout that transcribes every clip, a producer, a storyteller, a scriptwriter, a coach, a growth reviewer that only reads your account, an editing team and a checker. A job wakes only the seats it needs, usually one that makes and one that checks. You film, approve and post. Before filming, editing and posting, the producer checks for seven parts (hook, who, context, stakes, turn, payoff, next) and names what is missing.

The editing team is several small jobs: story cut, captions, sound, colour and finish, then a check by someone who did not edit. The cut is locked first, so the middle jobs can run at the same time, and only one agent changes the editing project. It works with the video editor you already have.

Raw footage and coaching notes stay in the job's private folder. The coaching ideas come from public short-form creators, put in our own words; most rest on opinion, so test them on your own account. Details: [`harness/profiles/media.md`](../../harness/profiles/media.md).

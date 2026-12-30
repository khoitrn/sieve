#!/usr/bin/env node
// Sieve CLI. Skills (init, validate, bridge, check, list, add, remove) and runs (drill ... recall).
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { existsSync } from "node:fs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const [cmd, ...rest] = process.argv.slice(2);

function run(file, args) {
  const r = spawnSync("node", [join(root, file), ...args], { stdio: "inherit" });
  process.exit(r.status ?? 1);
}

switch (cmd) {
  case "validate":
    run("scripts/validate-skill.mjs", rest.length ? rest : ["--all"]);
    break;

  case "bridge":
    // Write pointer files for agents that do not read AGENTS.md natively.
    // Pass --detect to only write for agents whose config dirs are present.
    run("scripts/bridge.mjs", rest);
    break;

  case "init": {
    // Default: interactive onboarding (interview + registry-recommended shortlist).
    // --all / --offline: old behavior, copy the whole bundled catalog, no prompts,
    // no network — for CI/scripted use. Also auto-detected whenever stdin isn't a
    // TTY — piped input, or invoked by a coding agent's own tool call rather than
    // a human typing at a terminal. The interactive interview can't get answers
    // from a stream nobody is writing to, and would otherwise hang forever
    // waiting for input that will never arrive.
    const explicitOffline = rest.includes("--all") || rest.includes("--offline");
    const skipOnboard = explicitOffline || !process.stdin.isTTY;
    if (skipOnboard && !explicitOffline) {
      console.log("No interactive terminal detected — skipping the interview, installing the full bundled catalog.\n");
    }
    const scriptArgs = rest.filter((a) => a !== "--all" && a !== "--offline");
    run(skipOnboard ? "scripts/init.mjs" : "scripts/onboard.mjs", scriptArgs);
    break;
  }

  case "team":
    // Put the vendor-neutral team (rules, roles, job board, handoff) into a project.
    run("scripts/team.mjs", rest);
    break;

  case "board": {
    // The project's own copy, so the board also works where Sieve isn't installed.
    const board = join(process.cwd(), "team", "board.mjs");
    if (!existsSync(board)) {
      console.error("no team/board.mjs here. Run `sieve team` in this folder first.");
      process.exit(1);
    }
    const r = spawnSync("node", [board, ...rest], { stdio: "inherit" });
    process.exit(r.status ?? 1);
  }

  case "check":
    // Report stale skills (by last_reviewed) and pending growth-loop items.
    run("scripts/check.mjs", rest);
    break;

  case "list":
    // Show what's actually installed, per the local sieve.index.json.
    run("scripts/list.mjs", rest);
    break;

  case "add":
    // Pull one more skill from the registry into an already-onboarded project.
    run("scripts/add.mjs", rest);
    break;

  case "remove":
    // Drop one installed skill. Guardrails need --force.
    run("scripts/remove.mjs", rest);
    break;

  case "new":
  case "share":
  case "context":
  case "drill":
  case "agent":
  case "resume":
  case "new-run":
  case "approve":
  case "recall":
  case "where":
  case "profiles":
  case "library":
  case "next":
  case "decide":
  case "trust":
  case "promote":
  case "ledger":
  case "doctor":
  case "install-guards":
  case "project-guard":
    // Runs layer: drill -> frozen plan -> human approval -> agents -> recall.
    // State lives in ~/.sieve, never inside the project repo.
    run("scripts/runs.mjs", [cmd, ...rest]);
    break;

  case "runs":
    // `sieve runs install` creates ~/.sieve and removes old agent links.
    run("scripts/runs.mjs", rest.length ? rest : ["install"]);
    break;

  case "-h":
  case "--help":
  case undefined:
    console.log(`sieve <command>

Team for any AI tool or a plain terminal (files live in your project):

  team [dir]           Add the team rules, roles, job board and handoff note; keeps your own files
  board [...]          Show the job board; also: new, set, brief <job>, check

Multi-agent runs (Claude Code in any terminal; state in ~/.sieve, never in your repo):

  runs install         Create ~/.sieve (and remove agent links from older versions)
  install-guards       (sudo) Root-own the guard and write Claude Code managed settings
  project-guard        (sudo) Run one folder's own guard scripts as managed hooks: add, remove, list
  doctor               Probe the guard, ledger, sandbox settings and install before unattended runs
  new <name>           Create a project folder OUTSIDE Sieve (~/Projects/<name>, or $SIEVE_PROJECTS), empty git repo
  share [name]         (you only) Create a PRIVATE GitHub repo for this project and push it; --invite a,b adds collaborators. Never public.
  context [--show]     This project's own context file (kept in ~/.sieve, not your repo); created from a template
  drill [profile]      Talk first: Claude Code with the interviewer (grill-me), writes only to the run folder;
                       profile is detected (research, ideas, client, startup, sales, media) or hinted
  approve <run-id>     A person approves the frozen plan; --check <run-id> to verify
  decide "<choice>"    A person records the decision for the current run (in the ledger)
  trust [guarded|owner]  Show or (you only) set how much the builder may do in this project:
                       guarded = allowlisted commands; owner = anything inside its sandbox, main included
  promote <note> <collection>  A person reviews a quarantined note and moves it into the library
  ledger [head]        Verify the whole ledger chain, or print its head to anchor elsewhere
  agent <role>         Open a worker with the runs layer attached
  --client <name>      (with any runs command) use that client's isolated home, web off
  recall [--all]       Where every run stands, with resume commands
  resume <session-id>  Resume a Claude Code session with the runs layer attached
  where                Current run folder for this repo
  new-run              Create a run folder for this repo
  profiles             Path to the run profile definitions
  next                 What the run should do next (collect, note, synthesize, suggest, decide)
  library [collection] List note collections, or the notes in one

Skill library:
  validate [path...]   Validate SKILL.md files (default: all in skills/); --strict enforces the skill standard
  bridge [--detect]    Write pointer files for non-AGENTS.md agents
  init [--all|--offline] [--detect-stack]  Onboard into the current project: interview +
                       registry-recommended skills (default), or --all/--offline for the
                       full bundled catalog; --detect-stack adds package.json-based tags
                       to the interview's focus answer
  check [--days N] [--updates]  Report stale skills and pending growth-loop items;
                       --updates also diffs installed skill versions against the registry
  list                 Show skills currently installed (guardrails vs catalog)
  add <name> [--force]     Pull one more skill from the registry into this project
  remove <name> [--force]  Drop one installed skill (--force required for guardrails)
`);
    process.exit(0);
    break;

  default:
    console.error(`unknown command: ${cmd}`);
    process.exit(1);
}

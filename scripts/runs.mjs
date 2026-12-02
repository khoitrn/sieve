#!/usr/bin/env node
// Sieve runs layer: drill -> frozen plan -> human approval -> agents -> recall.
// Run state lives in SIEVE_HOME (default ~/.sieve), never inside the project repo,
// so a project stays a clean repo you can publish or clone.
import { spawnSync, execSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync, readFileSync, readdirSync, symlinkSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const harness = join(root, "harness");
const home = process.env.SIEVE_HOME || join(homedir(), ".sieve");
const [cmd, ...args] = process.argv.slice(2);
const PROFILES = ["research", "ideas", "client", "startup"];

function projectDir() {
  try { return execSync("git rev-parse --show-toplevel", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); }
  catch { return process.cwd(); }
}
const env = { ...process.env, SIEVE_HOME: home, SIEVE_PROJECT_DIR: process.env.SIEVE_PROJECT_DIR || projectDir() };

function sh(script, a) {
  const r = spawnSync("bash", [join(harness, script), ...a], { stdio: "inherit", env });
  process.exit(r.status ?? 1);
}

function settingsFile() {
  mkdirSync(home, { recursive: true });
  const f = join(home, "settings.json");
  const hook = (n) => [{ type: "command", command: join(harness, "hooks", n) }];
  const settings = {
    permissions: { deny: [`Edit(${home}/state/**)`, `Write(${home}/state/**)`] },
    hooks: {
      PreToolUse: [{ matcher: "Bash", hooks: hook("guard.sh") }],
      Stop: [{ hooks: hook("handoff.sh") }],
      SessionEnd: [{ hooks: hook("handoff.sh") }],
    },
  };
  writeFileSync(f, JSON.stringify(settings, null, 2) + "\n");
  return f;
}

function claude(extra) {
  const base = ["--settings", settingsFile(), "--append-system-prompt", readFileSync(join(harness, "PLATFORM.md"), "utf8")];
  const r = spawnSync("claude", [...base, ...extra], { stdio: "inherit", env });
  if (r.error) { console.error("could not start `claude`; is Claude Code installed?"); process.exit(1); }
  process.exit(r.status ?? 0);
}

function install() {
  const target = join(homedir(), ".claude", "agents");
  mkdirSync(target, { recursive: true });
  for (const f of readdirSync(join(harness, "agents"))) {
    const dest = join(target, f);
    if (existsSync(dest)) { console.log(`  skip  ${dest} (already exists)`); continue; }
    symlinkSync(join(harness, "agents", f), dest);
    console.log(`  link  ${dest}`);
  }
  mkdirSync(join(home, "state"), { recursive: true });
  mkdirSync(join(home, "ventures"), { recursive: true });
  console.log(`\nRun state lives in ${home}. Put private context about yourself in ${join(home, "CONTEXT.md")}.`);
}

switch (cmd) {
  case "drill": {
    // Optional first word is a profile hint: sieve drill [research|ideas|client|startup] [...]
    const hint = PROFILES.includes(args[0]) ? args.shift() : null;
    const opener = `Start a Sieve drill.${hint ? ` Profile hint: ${hint} (a starting guess, not a decision).` : " Work out the profile from the conversation."}`;
    claude(["--permission-mode", "plan", "--model", "claude-opus-5-5", "--agent", "interviewer", ...args, opener]);
    break;
  }
  case "profiles": console.log(join(harness, "profiles")); break;
  case "agent":   if (!args[0]) { console.error("usage: sieve agent <role>"); process.exit(1); }
                  claude(["--agent", args[0], ...args.slice(1)]); break;
  case "resume":  claude(["--resume", ...args]); break;
  case "new-run": sh("new-run.sh", args); break;
  case "approve": sh("approve.sh", args); break;
  case "recall":  sh("recall.sh", args); break;
  case "where": {
    const runs = join(home, "state", basename(env.SIEVE_PROJECT_DIR), "runs");
    const all = existsSync(runs) ? readdirSync(runs).filter((d) => statSync(join(runs, d)).isDirectory()).sort() : [];
    console.log(all.length ? join(runs, all[all.length - 1]) : runs);
    break;
  }
  case "install": install(); break;
  default:
    console.error(`unknown runs command: ${cmd}`); process.exit(1);
}

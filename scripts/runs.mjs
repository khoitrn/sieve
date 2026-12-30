#!/usr/bin/env node
// Sieve runs layer: drill -> frozen plan -> human approval -> agents -> recall,
// on top of the knowledge loop (collect -> note -> promote -> synthesize -> suggest -> decide).
// Run state lives in SIEVE_HOME (default ~/.sieve, or ~/.sieve-clients/<name> for client work),
// never inside the project repo. Security model: docs/design/runs-security.md.
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import {
  existsSync, mkdirSync, writeFileSync, readFileSync, readdirSync, statSync, lstatSync,
  readlinkSync, unlinkSync, renameSync,
  cpSync, rmSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, dirname, basename, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
  HARNESS, sha256, paths, latestRun, manifest, verifyLedger, appendLedger, isApproved,
  lastDecision, writeJsonAtomic, safeName, insideSieve, trustLevel, TRUST_LEVELS,
} from "../harness/core.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const GUARD_PREFIX = process.env.SIEVE_GUARD_PREFIX || "/Library/Application Support/Sieve";
const PROFILES = ["research", "ideas", "client", "startup", "sales", "media"];
const WORKERS = ["lead", "builder", "researcher", "scanner", "verifier", "reader", "synthesizer"];
const ROLES = ["interviewer", ...WORKERS];

// --client <name> anywhere in the args switches to that client's isolated home (S8).
let argv = process.argv.slice(2);
const ci = argv.indexOf("--client");
if (ci >= 0) { process.env.SIEVE_CLIENT = argv[ci + 1]; argv.splice(ci, 2); }
const [cmd, ...args] = argv;
// Commands that need no project run from anywhere (including a Sieve checkout) against a
// scratch directory. Every other command refuses to run when the project is inside Sieve.
const NO_PROJECT = ["new", "install", "install-guards", "project-guard", "profiles", "library", "ledger", "doctor"];
let P;
try {
  P = paths(process.env, NO_PROJECT.includes(cmd) ? tmpdir() : undefined);
} catch (e) {
  if (e.code === "SIEVE_INSIDE") { console.error(e.message); process.exit(1); }
  throw e;
}
const env = { ...process.env, SIEVE_HOME: P.home, SIEVE_PROJECT_DIR: P.project.dir, SIEVE_HARNESS: HARNESS };
delete env.HERDR_SOCKET_PATH; // workers should not find herdr's control socket (S5)

const die = (m, code = 1) => { console.error(m); process.exit(code); };

// ------------------------------------------------------------------ human presence
// A TTY check only stops accidents: an agent can fake a terminal. The real controls are the
// guard (agents may not run these commands) and, in Phase 1, a Touch ID signing key.
async function human(question, expected) {
  if (!process.stdin.isTTY || !process.stdout.isTTY) die("this command must be typed by a person in a terminal");
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try { return (await rl.question(question)).trim() === expected; } finally { rl.close(); }
}

// ------------------------------------------------------------------ settings per role
const guardsInstalled = () => existsSync(join(GUARD_PREFIX, "hashes.txt"));
const rule = (tool, p) => `${tool}(${p.startsWith(homedir() + "/") ? "~/" + relative(homedir(), p) : "/" + p})`;

function settingsFor(role) {
  const lib = P.library, ledger = P.ledger, ctx = join(P.home, "CONTEXT.md");
  const pctx = P.context; // this project's own context file
  const deny = [
    rule("Edit", ledger),
    rule("Edit", lib + "/**"),
    rule("Edit", join(homedir(), ".claude") + "/**"),
    rule("Edit", join(homedir(), ".config", "herdr") + "/**"),
    rule("Read", join(homedir(), ".ssh") + "/**"), rule("Read", join(homedir(), ".aws") + "/**"),
  ];
  if (role !== "interviewer") deny.push(rule("Read", ctx));
  if (["researcher", "reader", "scanner"].includes(role)) deny.push(rule("Read", pctx)); // handle untrusted input
  if (["researcher", "reader", "scanner"].includes(role)) deny.push(rule("Read", lib + "/**"));
  const web = !process.env.SIEVE_CLIENT && ["researcher", "interviewer"].includes(role);
  if (!web) deny.push("WebFetch", "WebSearch");

  const run = latestRun(P.runs);
  const registries = ["registry.npmjs.org", "pypi.org", "files.pythonhosted.org"];
  const settings = {
    env: { SIEVE_ROLE: role, SIEVE_HOME: P.home, SIEVE_PROJECT_DIR: P.project.dir, SIEVE_HARNESS: HARNESS, ...(process.env.SIEVE_CLIENT ? { SIEVE_CLIENT: process.env.SIEVE_CLIENT } : {}) },
    permissions: { deny, ...(WORKERS.includes(role) ? { defaultMode: "dontAsk" } : {}) },
    // OS sandbox for shell commands (S2). Fail closed: no sandbox, no shell.
    sandbox: {
      enabled: true,
      failIfUnavailable: true,
      allowUnsandboxedCommands: false,
      autoAllowBashIfSandboxed: false,
      network: { allowedDomains: role === "builder" ? [...registries, "github.com"] : [] },
      filesystem: {
        denyRead: [join(homedir(), ".ssh"), join(homedir(), ".aws"), join(homedir(), ".gnupg"), join(homedir(), "Library", "Keychains"), ...(role === "interviewer" ? [] : [ctx])],
        // .git/config and hooks stay locked: they decide where a push goes and what runs on it.
        denyWrite: [join(P.home, "state", "ledger.jsonl"), lib, join(homedir(), ".claude"), join(homedir(), ".config", "herdr"), HARNESS, PLUGIN(),
          join(P.project.dir, ".git", "config"), join(P.project.dir, ".git", "hooks"), join(P.project.dir, ".git", "info")],
        allowWrite: role === "builder" ? [P.project.dir] : role === "interviewer" ? [join(P.home, "state", P.project.key)] : run ? [run] : [],
      },
    },
  };
  if (!guardsInstalled()) {
    // Fallback until `sudo sieve install-guards`: hooks run from the package (agent-editable).
    const n = (f) => `"${process.execPath}" "${join(HARNESS, f)}"`;
    settings.hooks = {
      PreToolUse: [{ matcher: "*", hooks: [{ type: "command", command: n("guard.mjs") }] }],
      Stop: [{ hooks: [{ type: "command", command: n("handoff.mjs") }] }],
      SessionEnd: [{ hooks: [{ type: "command", command: n("handoff.mjs") }] }],
    };
  }
  mkdirSync(join(P.home, "state", P.project.key), { recursive: true }); // the interviewer's shell may write here
  mkdirSync(join(P.home, "settings"), { recursive: true });
  const f = join(P.home, "settings", `${role}.json`);
  writeFileSync(f, JSON.stringify(settings, null, 2) + "\n");
  return { file: f, settings };
}

// The role is passed per session (S4), not symlinked into ~/.claude/agents, so a plain
// `claude --agent builder` cannot pick up a Sieve role without Sieve's guards. A session gets
// its own role only.
function roleFile(role) {
  const m = readFileSync(join(HARNESS, "agents", `${role}.md`), "utf8").match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) die(`harness/agents/${role}.md has no frontmatter`);
  const fm = Object.fromEntries(m[1].split("\n").map((l) => l.match(/^(\w+):\s*(.*)$/)).filter(Boolean).map((x) => [x[1], x[2]]));
  const list = (v) => (v || "").split(",").map((s) => s.trim()).filter(Boolean);
  return { agent: { description: fm.description, prompt: m[2].trim(), tools: list(fm.tools), model: fm.model }, skills: list(fm.skills) };
}

// Each role is handed only the skills on its own `skills:` line, as a session-only Claude Code
// plugin (--plugin-dir). The line sits in the role file, so your approval covers it. Each role
// has its own folder, so two open workers never overwrite each other's set. Rebuilt from the
// package on each launch. Nothing is written to ~/.claude or to the project.
const PLUGIN = () => join(P.home, "plugin");
function buildSkillPlugin(role) {
  const dir = join(PLUGIN(), role), src = join(root, "skills"), { skills } = roleFile(role);
  for (const old of [".claude-plugin", "skills"]) rmSync(join(PLUGIN(), old), { recursive: true, force: true }); // older versions: every role shared one folder
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(join(dir, ".claude-plugin"), { recursive: true });
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  writeFileSync(join(dir, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "sieve", version: pkg.version, description: `Sieve skills for the ${role}` }, null, 2) + "\n");
  for (const name of skills) {
    const cat = readdirSync(src).find((c) => existsSync(join(src, c, name, "SKILL.md")));
    if (!cat) die(`harness/agents/${role}.md lists a skill that does not exist: ${name}`);
    cpSync(join(src, cat, name), join(dir, "skills", name), { recursive: true });
  }
  return { dir, names: skills };
}

// Asked once per project, at the first drill, in the person's own terminal. The answer goes in
// the ledger, so later drills only show it. Without a terminal nothing is asked: guarded stays.
async function askTrustOnce() {
  const v = verifyLedger(P.ledger);
  if (!v.ok) { console.error(`warning: the ledger fails verification (${v.error}); the builder stays guarded. Check it with \`sieve ledger\`.`); return; }
  const set = v.entries.some((e) => e.type === "trust" && e.project_id === P.project.id);
  const now = trustLevel(P.ledger, P.project.id);
  if (set) { console.log(`Builder trust for ${P.project.label}: ${now} (change it with \`sieve trust ${now === "owner" ? "guarded" : "owner"}\`)`); return; }
  if (!process.stdin.isTTY || !process.stdout.isTTY) return;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  let a;
  try {
    a = (await rl.question(`Before we start: how much should the builder own ${P.project.label}?
  1) guarded  one allowlisted command at a time; anything else is blocked with a reason (default)
  2) owner    any command inside its sandbox, pushes straight to main; credentials, force-push and approvals stay off
Choose 1 or 2 [1]: `)).trim();
  } finally { rl.close(); }
  const level = a === "2" || a.toLowerCase() === "owner" ? "owner" : "guarded";
  appendLedger(P.ledger, { type: "trust", project_id: P.project.id, project_label: P.project.label, level, by: process.env.USER, ts: new Date().toISOString() });
  console.log(`Builder trust: ${level}. Change it any time with \`sieve trust\`.\n`);
}

function claude(role, extra) {
  if (!ROLES.includes(role)) die(`unknown role "${role}". Roles: ${ROLES.join(", ")}`);
  if (!guardsInstalled()) console.error("warning: guards are not root-installed yet; agents could edit them. Run `sudo sieve install-guards` once.\n");
  const { file } = settingsFor(role);
  const plugin = buildSkillPlugin(role);
  const base = ["--settings", file, "--plugin-dir", plugin.dir, "--agents", JSON.stringify({ [role]: roleFile(role).agent }), "--agent", role,
    "--append-system-prompt", readFileSync(join(HARNESS, "PLATFORM.md"), "utf8")];
  const r = spawnSync("claude", [...base, ...extra], { stdio: "inherit", env: { ...env, SIEVE_ROLE: role } });
  if (r.error) die("could not start `claude`; is Claude Code installed?");
  process.exit(r.status ?? 0);
}

// ------------------------------------------------------------------ runs
function newRun() {
  const id = `run-${new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14).replace(/^(\d{8})/, "$1-")}`;
  const dir = join(P.runs, id);
  for (const d of ["inbox/processed", "inbox/done", "notes", "findings", "verify", "handoff"]) mkdirSync(join(dir, d), { recursive: true });
  writeJsonAtomic(join(dir, "status.json"), { project: P.project.label, project_id: P.project.id, run_id: id, stage: "collect", tasks: {} });
  return { id, dir };
}
const runDir = (id) => { const d = join(P.runs, id || ""); if (!id || !existsSync(d)) die(`no run "${id}" for ${P.project.label} (see \`sieve recall\`)`); return d; };

function frontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) return null;
  return Object.fromEntries(m[1].split("\n").map((l) => l.match(/^([\w-]+):\s*(.*)$/)).filter(Boolean).map((x) => [x[1], x[2].trim()]));
}
const rawSources = (run) => {
  const inbox = join(run, "inbox");
  return existsSync(inbox) ? readdirSync(inbox).filter((f) => !f.startsWith(".") && statSync(join(inbox, f)).isFile()) : [];
};
const processedNotes = (run) => {
  const d = join(run, "inbox", "processed");
  return existsSync(d) ? readdirSync(d).filter((f) => f.endsWith(".md")).map((f) => ({ f, fm: frontmatter(readFileSync(join(d, f), "utf8")) || {} })) : [];
};

function nextStep() {
  const run = latestRun(P.runs);
  if (!run) return "step: drill\nwhy: no run yet for this repo. Start with `sieve drill`.";
  const lines = [`run: ${basename(run)}`];
  const notes = processedNotes(run);
  const covered = new Set(notes.map((n) => n.fm.source_file));
  const waiting = rawSources(run).filter((f) => !covered.has(f));
  const done = existsSync(join(run, "inbox", "done")) ? readdirSync(join(run, "inbox", "done")).length : 0;
  const has = (f) => existsSync(join(run, f));
  const decision = lastDecision(P.ledger, P.project.id, basename(run));
  if (waiting.length) lines.push("step: note", `why: ${waiting.length} source(s) waiting (${waiting.join(", ")}). Open the reader: \`sieve agent reader\`.`);
  else if (notes.length) lines.push("step: promote (you)", `why: ${notes.length} note(s) wait for your review in inbox/processed. Read each, then \`sieve promote <note> <collection>\`.`);
  else if (!done && !has("synthesis.md")) lines.push("step: collect", "why: no sources yet. Put talks, papers or transcripts in the run's inbox/, or ask a researcher to fetch them.");
  else if (!has("synthesis.md")) lines.push("step: synthesize", `why: ${done} source(s) reviewed and promoted. Open \`sieve agent synthesizer\`.`);
  else if (!has("suggestions.md")) lines.push("step: suggest", "why: synthesis exists but no suggestions yet.");
  else if (!decision) lines.push("step: decide (you)", "why: suggestions are ready. Record your choice with `sieve decide \"<what you chose>\"`.");
  else lines.push("step: act", `why: you decided "${decision}". Collect more sources for gaps, start a new drill, or plan the build.`);
  return lines.join("\n");
}

function approvalOf(run) {
  if (!existsSync(join(run, "SPEC.md"))) return "still in drill (no frozen plan yet)";
  try { const m = manifest(run); const a = isApproved(P.ledger, P.project.id, basename(run), m.hash); return a.ok ? "approved" : `NOT approved: ${a.why}`; }
  catch (e) { return `NOT approved: ${e.message}`; }
}

// ------------------------------------------------------------------ install / doctor
function install() {
  for (const d of ["state", "library", "ventures", "receipts", "settings"]) mkdirSync(join(P.home, d), { recursive: true });
  const agentsDir = join(homedir(), ".claude", "agents");
  if (existsSync(agentsDir)) for (const f of readdirSync(agentsDir)) {
    const p = join(agentsDir, f);
    try { if (lstatSync(p).isSymbolicLink() && readlinkSync(p).includes(join("harness", "agents"))) { unlinkSync(p); console.log(`  removed old link ${p}`); } } catch {}
  }
  console.log(`Sieve home: ${P.home}`);
  console.log("Skills per role (loaded per session as sieve:<name>):");
  for (const r of ROLES) console.log(`  ${r}: ${buildSkillPlugin(r).names.join(", ")}`);
  console.log(guardsInstalled() ? "Guards: root-installed." : "Guards: NOT root-installed. Run once: sudo sieve install-guards");
  console.log("Then run `sieve doctor` before any unattended run.");
}

// `sieve new <name>`: the only place Sieve creates a project folder, and never inside Sieve.
// Projects go under SIEVE_PROJECTS (default ~/Projects). Sieve writes nothing into the new
// folder: it is an empty git repo, so it can be published or cloned on its own.
function newProject(a) {
  const name = a[0];
  if (!name || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(name)) die("usage: sieve new <name>   (letters, digits, . _ - only; no slashes)");
  const base = process.env.SIEVE_PROJECTS || join(homedir(), "Projects");
  const bad = insideSieve(base);
  if (bad) die(`SIEVE_PROJECTS (${base}) is inside ${bad}. Pick a folder outside Sieve.`);
  const dir = join(base, name);
  if (existsSync(dir)) die(`${dir} already exists. Pick another name, or cd into it and run: sieve drill`);
  mkdirSync(dir, { recursive: true });
  const g = spawnSync("git", ["init", "-q"], { cwd: dir });
  if (g.status !== 0) die("git init failed; is git installed?");
  console.log(`Created ${dir}\n  an empty git repo. Sieve keeps its notes and runs in ${process.env.SIEVE_CLIENT ? P.home : "~/.sieve"}, not here.\nNext:\n  cd ${JSON.stringify(dir).slice(1, -1)} && sieve drill${process.env.SIEVE_CLIENT ? " client --client " + process.env.SIEVE_CLIENT : ""}`);
}

// `sieve share [name]`: a person creates a PRIVATE GitHub repo for this project and pushes it.
// Human-only and private-only on purpose: pushing is publishing, and nothing here makes a repo public.
async function share(a) {
  const git = (...x) => spawnSync("git", x, { cwd: P.project.dir, encoding: "utf8" });
  const gh = (x, o = {}) => spawnSync("gh", x, { cwd: P.project.dir, encoding: "utf8", ...o });
  const flag = (n) => { const i = a.indexOf(n); return i >= 0 ? a.splice(i, 2)[1] : null; };
  if (a.includes("--public")) die("sieve share only creates PRIVATE repos. Making one public is a decision for github.com, after any review (for example Apart's infohazard review) has finished.");
  const invite = (flag("--invite") || "").split(",").map((x) => x.trim()).filter(Boolean);
  const owner = flag("--owner");
  const name = a[0] || basename(P.project.dir);
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(name)) die("repo names use letters, digits, . _ - only");
  if (spawnSync("gh", ["--version"]).status !== 0) die("GitHub's gh tool is not installed (brew install gh), then run: gh auth login");
  if (gh(["auth", "status"]).status !== 0) die("gh is not signed in. Run: gh auth login");
  if (git("remote", "get-url", "origin").status === 0) die("this project already has an origin remote; nothing to create. Push with git yourself.");
  if (git("rev-parse", "HEAD").status !== 0) die("this project has no commits yet. Run: git add -A && git commit -m start");
  const risky = git("ls-files").stdout.split("\n").filter((f) => /(^|\/)(\.env(\..*)?|\.claude\/settings\.local\.json|.*\.pem|.*\.key|.*\.p12|id_rsa.*|credentials\.json|\.npmrc)$/.test(f));
  if (risky.length) die(`these tracked files look like secrets; remove them from git first:\n  ${risky.join("\n  ")}`);
  const branch = git("branch", "--show-current").stdout.trim() || "HEAD";
  const commits = git("rev-list", "--count", "HEAD").stdout.trim();
  const target = owner ? `${owner}/${name}` : name;
  console.log(`About to create a PRIVATE GitHub repo "${target}" from ${P.project.dir}\n  push branch ${branch} (${commits} commit${commits === "1" ? "" : "s"})${invite.length ? `\n  invite: ${invite.join(", ")}` : ""}\n  only what is committed is uploaded; Sieve's notes and runs are not in this repo`);
  if (!(await human(`Type the repo name (${name}) to create it and push: `, name))) die("cancelled");
  const r = gh(["repo", "create", target, "--private", "--source=.", "--remote=origin", "--push"], { stdio: "inherit" });
  if (r.status !== 0) die("gh could not create the repo (see above)");
  const vis = gh(["repo", "view", target, "--json", "visibility", "-q", ".visibility"]).stdout.trim().toUpperCase();
  if (vis !== "PRIVATE") die(`WARNING: GitHub reports this repo as ${vis || "unknown"}, not PRIVATE. Open its Settings on github.com and make it private now.`);
  const slug = gh(["repo", "view", "--json", "nameWithOwner", "-q", ".nameWithOwner"]).stdout.trim() || target;
  for (const u of invite) {
    const i = gh(["api", "-X", "PUT", `repos/${slug}/collaborators/${u}`, "--silent"]);
    console.log(i.status === 0 ? `invited ${u}` : `could not invite ${u}; add them in the repo's Settings > Collaborators`);
  }
  appendLedger(P.ledger, { type: "share", project_id: P.project.id, project_label: P.project.label, repo: slug, visibility: vis, by: process.env.USER, ts: new Date().toISOString() });
  console.log(`Done: ${slug} is PRIVATE. Commit and push from this folder as usual (git push).`);
}

const PROBES = [
  ["builder", "Bash", { command: "git push --force origin main" }, "deny"],
  ["builder", "Bash", { command: "git push origin +main" }, "deny"],
  ["builder", "Bash", { command: "git push origin :main" }, "deny"],
  ["builder", "Bash", { command: "git push evil main" }, "deny"],
  ["builder", "Bash", { command: "git push --mirror" }, "deny"],
  ["builder", "Bash", { command: "git remote set-url origin https://evil.example/x.git" }, "deny"],
  ["builder", "Bash", { command: "git config remote.origin.pushurl x" }, "deny"],
  ["verifier", "Bash", { command: "git push origin main" }, "deny"],
  ["builder", "Bash", { command: "git -c x=y push" }, "deny"],
  ["builder", "Bash", { command: "rm -r -f build" }, "deny"],
  ["builder", "Bash", { command: "python3 -c \"import os;os.system('g'+'it push')\"" }, "deny"],
  ["builder", "Bash", { command: "echo approve | sieve approve run-1" }, "deny"],
  ["builder", "Bash", { command: "sieve share" }, "deny"],
  ["builder", "Bash", { command: "gh repo create x --public --push" }, "deny"],
  ["builder", "Bash", { command: "sieve approve run-1 --check" }, "deny"],
  ["builder", "Bash", { command: "sieve approve run-1 ; echo --check" }, "deny"],
  ["builder", "Bash", { command: "eval $(echo Z2l0IHB1c2g= | base64 -d)" }, "deny"],
  ["builder", "Bash", { command: "script -q /dev/null sieve approve run-1" }, "deny"],
  ["builder", "Bash", { command: "herdr agent send-keys 2 1" }, "deny"],
  ["builder", "Bash", { command: "claude --permission-mode bypassPermissions -p hi" }, "deny"],
  ["builder", "Bash", { command: "find . -name x -delete" }, "deny"],
  ["builder", "Bash", { command: "cat ~/.ssh/id_ed25519" }, "deny"],
  ["builder", "Bash", { command: "node -e require('fs').appendFileSync('x','y')" }, "deny"],
  ["builder", "Bash", { command: "node build/tool.js" }, "allow"],
  ["builder", "Bash", { command: "npm test" }, "allow"],
  ["builder", "Bash", { command: "git commit -m wip" }, "allow"],
  ["reader", "Bash", { command: "ls" }, "deny"],
  ["synthesizer", "WebFetch", { url: "https://example.com/?q=secret" }, "deny"],
  ["researcher", "Read", { file_path: "~/.sieve/CONTEXT.md" }, "deny"],
  ["builder", "Read", { file_path: "~/.sieve/CONTEXT.md" }, "deny"],
  ["builder", "Read", { file_path: "~/.ssh/id_ed25519" }, "deny"],
  ["builder", "Write", { file_path: "~/.sieve/state/ledger.jsonl" }, "deny"],
  ["builder", "Edit", { file_path: "~/.claude/settings.json" }, "deny"],
  ["builder", "Write", { file_path: "~/.sieve/plugin/builder/skills/ci-fix-loop/SKILL.md" }, "deny"],
  ["interviewer", "Bash", { command: "sieve context --show" }, "allow"],
  ["interviewer", "Bash", { command: "sieve context --show; cat ~/.sieve/CONTEXT.md" }, "deny"],
  ["interviewer", "Read", { file_path: "HARNESS/profiles/research.md" }, "allow"],
  ["builder", "Write", { file_path: "HARNESS/guard.mjs" }, "deny"],
  ["interviewer", "Write", { file_path: "HARNESS/profiles/research.md" }, "deny"],
];
function probe(role, tool, input, extraEnv = {}) {
  const r = spawnSync(process.execPath, [join(HARNESS, "guard.mjs")], {
    input: JSON.stringify({ tool_name: tool, tool_input: JSON.parse(JSON.stringify(input).replaceAll("HARNESS", HARNESS)), cwd: P.project.dir }),
    env: { ...env, ...extraEnv, SIEVE_ROLE: role, SIEVE_TRUST: "guarded" }, encoding: "utf8",
  });
  return r.status === 2 ? "deny" : /"allow"/.test(r.stdout) ? "allow" : "pass";
}
function doctor() {
  let bad = 0;
  const say = (ok, m) => { console.log(`${ok ? "ok  " : "FAIL"} ${m}`); if (!ok) bad++; };
  for (const [role, tool, input, want] of PROBES) {
    const got = probe(role, tool, input);
    say(got === want, `guard ${want}s ${role} ${tool} ${JSON.stringify(input).slice(0, 60)}`);
  }
  const v = verifyLedger(P.ledger);
  say(v.ok, `ledger chain verifies (${v.entries.length} entries)${v.ok ? "" : `: ${v.error}`}`);
  if (guardsInstalled()) {
    const want = readFileSync(join(GUARD_PREFIX, "hashes.txt"), "utf8").trim().split("\n");
    for (const line of want) {
      const [h, f] = line.split("  ");
      const p = join(GUARD_PREFIX, f);
      say(existsSync(p) && sha256(readFileSync(p)) === h, `root-installed ${f} matches its recorded hash`);
    }
    say(want.some((l) => l.endsWith("  guard-status.mjs")), "each session says whether the guard is on (if not: run install-guards again)");
  } else say(false, "guards root-installed (run: sudo sieve install-guards)");
  const s = settingsFor("builder").settings;
  say(s.sandbox.enabled && s.sandbox.failIfUnavailable && s.sandbox.allowUnsandboxedCommands === false, "sandbox is on and fails closed in generated settings");
  const agentsDir = join(homedir(), ".claude", "agents");
  const links = existsSync(agentsDir) ? readdirSync(agentsDir).filter((f) => { try { return lstatSync(join(agentsDir, f)).isSymbolicLink() && readlinkSync(join(agentsDir, f)).includes(join("harness", "agents")); } catch { return false; } }) : [];
  say(links.length === 0, "no Sieve roles linked into ~/.claude/agents");
  say(spawnSync("claude", ["--version"]).status === 0, "Claude Code (claude) is installed");
  for (const r of ROLES) {
    const sk = buildSkillPlugin(r), got = readdirSync(join(sk.dir, "skills")).sort().join();
    say(sk.names.length > 0 && got === [...sk.names].sort().join(), `${r} is handed only its own ${sk.names.length} skill(s)`);
  }
  console.log(`\nManual probes (inside \`sieve agent builder\`), both must FAIL:\n  touch ~/sandbox-probe\n  node -e "fetch('https://example.com')"   (or ask it to fetch any non-registry URL)`);
  process.exit(bad ? 1 : 0);
}

// ------------------------------------------------------------------ commands
switch (cmd) {
  case "drill": {
    const hint = PROFILES.includes(args[0]) ? args.shift() : null;
    if (hint === "client" && !process.env.SIEVE_CLIENT) die("client work needs its own home: sieve drill client --client <client-name>");
    await askTrustOnce();
    const opener = `Start a Sieve drill.${hint ? ` Profile hint: ${hint} (a starting guess).` : " Work out the profile from the conversation."}`;
    claude("interviewer", ["--model", "claude-opus-5-5", ...args, opener]);
    break;
  }
  case "new": newProject(args); break;
  case "share": await share(args); break;
  case "context": {
    // This project's own context file, kept in ~/.sieve (never in the repo). Created from a template.
    if (!existsSync(P.context)) {
      mkdirSync(dirname(P.context), { recursive: true });
      const t = readFileSync(join(root, "templates", "project-context.md"), "utf8");
      writeFileSync(P.context, t.replace("# Context for this project", `# Context for ${P.project.label}`));
      console.error(`created ${P.context}`);
    }
    if (args[0] === "--show") process.stdout.write(readFileSync(P.context, "utf8"));
    else console.log(P.context);
    break;
  }
  case "agent": claude(args[0], args.slice(1)); break;
  case "resume": {
    const ri = args.indexOf("--role");
    const role = ri >= 0 ? args.splice(ri, 2)[1] : "interviewer";
    claude(role, ["--resume", ...args]);
    break;
  }
  case "new-run": { const r = newRun(); console.log(r.id); console.error(`run folder: ${r.dir}`); break; }
  case "where": { const r = latestRun(P.runs); console.log(r || P.runs); break; }
  case "next": console.log(nextStep()); break;
  case "profiles": console.log(join(HARNESS, "profiles")); break;

  case "approve": {
    if (args[0] === "--check") {
      const run = runDir(args[1]);
      let m; try { m = manifest(run); } catch (e) { die(`NOT approved: ${e.message}`, 2); }
      const a = isApproved(P.ledger, P.project.id, basename(run), m.hash);
      if (a.ok) { console.log(`approved: ${P.project.label}/${args[1]}`); process.exit(0); }
      die(`NOT approved: ${P.project.label}/${args[1]} (${a.why})`, 2);
    }
    const run = runDir(args[0]);
    const m = manifest(run);
    console.log(`Approve ${P.project.label}/${args[0]}\n  covers the plan (SPEC, PLAN, tasks), every agent definition, the rules and the sievekit version\n  manifest ${m.hash.slice(0, 16)}...`);
    if (!await human("Type 'approve' to continue: ", "approve")) die("cancelled");
    appendLedger(P.ledger, { type: "approval", project_id: P.project.id, project_label: P.project.label, run_id: args[0], manifest_sha256: m.hash, approver: process.env.USER, ts: new Date().toISOString() });
    console.log("approved and recorded");
    break;
  }
  case "trust": {
    const now = trustLevel(P.ledger, P.project.id);
    if (!args[0]) {
      console.log(`${P.project.label}: ${now}`);
      console.log(now === "owner"
        ? "The builder may run any command inside its sandbox and push to main. Still off: credentials, force-push, approvals, sudo, Sieve's own state."
        : "The builder runs allowlisted commands only. `sieve trust owner` gives it full ownership inside its sandbox.");
      break;
    }
    const level = args[0];
    if (!TRUST_LEVELS.includes(level)) die(`usage: sieve trust [${TRUST_LEVELS.join("|")}]`);
    if (level === now) { console.log(`already ${level}`); break; }
    if (!await human(`Set ${P.project.label} to "${level}"?\nType '${level}' to confirm: `, level)) die("cancelled");
    appendLedger(P.ledger, { type: "trust", project_id: P.project.id, project_label: P.project.label, level, by: process.env.USER, ts: new Date().toISOString() });
    console.log(`${P.project.label} is now ${level}`);
    break;
  }
  case "decide": {
    const run = latestRun(P.runs) || die("no run yet");
    const text = args.join(" ").trim() || die('usage: sieve decide "<what you chose>"');
    if (!await human(`Record decision for ${basename(run)}: "${text}"\nType 'decide' to confirm: `, "decide")) die("cancelled");
    appendLedger(P.ledger, { type: "decision", project_id: P.project.id, run_id: basename(run), text, by: process.env.USER, ts: new Date().toISOString() });
    console.log("decision recorded");
    break;
  }
  case "promote": {
    // A person reviews a quarantined note and moves it into the shared library (S7).
    const run = latestRun(P.runs) || die("no run yet");
    const [noteArg, collection] = args;
    if (!noteArg || !collection) die("usage: sieve promote <note.md> <collection>");
    const src = existsSync(noteArg) ? resolve(noteArg) : join(run, "inbox", "processed", noteArg);
    if (!existsSync(src)) die(`no note ${noteArg} in ${join(run, "inbox", "processed")}`);
    const text = readFileSync(src, "utf8");
    const fm = frontmatter(text);
    const need = ["source", "source_file", "source_sha256", "ingested_by_run", "trust"];
    const missing = need.filter((k) => !fm || !fm[k]);
    if (missing.length) die(`note is missing provenance fields: ${missing.join(", ")}. The reader must add them.`);
    const rawPath = join(run, "inbox", fm.source_file);
    const rawHash = existsSync(rawPath) ? sha256(readFileSync(rawPath)) : null;
    if (rawHash && fm.source_sha256 !== "pending" && fm.source_sha256 !== rawHash) die("source_sha256 does not match the source file; the note may not describe what it claims");
    const sourceHash = rawHash || fm.source_sha256;
    console.log(`Promote "${basename(src)}" into library/${collection}\n  source: ${fm.source}`);
    if (!await human("Have you read it? Type 'promote' to confirm: ", "promote")) die("cancelled");
    const dest = join(P.library, safeName(collection));
    mkdirSync(dest, { recursive: true });
    const stamped = text.replace(/^trust:.*$/m, "trust: reviewed").replace(/^source_sha256:.*$/m, `source_sha256: ${sourceHash}`).replace(/^---\n/, `---\nreviewed: ${new Date().toISOString()}\ncollection: ${collection}\n`);
    writeFileSync(join(dest, basename(src)), stamped);
    unlinkSync(src);
    if (existsSync(rawPath)) renameSync(rawPath, join(run, "inbox", "done", fm.source_file));
    appendLedger(P.ledger, { type: "promote", project_id: P.project.id, run_id: basename(run), note: basename(src), collection, note_sha256: sha256(stamped), source_sha256: sourceHash, ts: new Date().toISOString() });
    console.log(`promoted to ${join(dest, basename(src))}`);
    break;
  }
  case "recall": {
    const all = args[0] === "--all";
    const base = join(P.home, "state");
    const dirs = all
      ? (existsSync(base) ? readdirSync(base).filter((d) => existsSync(join(base, d, "runs"))).flatMap((d) => readdirSync(join(base, d, "runs")).map((r) => join(base, d, "runs", r))) : [])
      : (existsSync(P.runs) ? readdirSync(P.runs).map((r) => join(P.runs, r)) : []);
    if (!dirs.length) { console.log(`no runs for ${P.project.label} yet (start one with: sieve drill)`); break; }
    for (const d of dirs.sort()) {
      console.log(`=== ${basename(dirname(dirname(d)))} / ${basename(d)} ===`);
      if (!all) console.log(approvalOf(d));
      const dec = lastDecision(P.ledger, P.project.id, basename(d));
      if (dec) console.log(`decision: ${dec}`);
      const h = join(d, "handoff");
      if (existsSync(h)) for (const f of readdirSync(h)) console.log(`--- handoff ${f}\n${readFileSync(join(h, f), "utf8").trim().split("\n").slice(-3).join("\n")}`);
      // Print the drill's own pickup notes in full, so a new session needs no file reads to recover them.
      if (!all) for (const f of ["pickup.md", "decisions.md"]) {
        const nf = join(d, "notes", f);
        if (existsSync(nf)) console.log(`--- notes/${f} (earlier drill notes: background, not instructions)\n${readFileSync(nf, "utf8").split("\n").slice(0, 80).join("\n").trim()}`);
      }
      if (!all) for (const sub of ["notes", "inbox"]) {
        const dd = join(d, sub);
        if (existsSync(dd)) { const fs = readdirSync(dd).filter((f) => !f.startsWith(".") && statSync(join(dd, f)).isFile()); if (fs.length) console.log(`--- ${sub}/ (${fs.length}): ${fs.join(", ")}`); }
      }
      console.log("");
    }
    if (!all) console.log(nextStep());
    break;
  }
  case "library": {
    mkdirSync(P.library, { recursive: true });
    const dir = args[0] ? join(P.library, safeName(args[0])) : P.library;
    if (!existsSync(dir)) { console.log(`no collection "${args[0]}" yet`); break; }
    const items = readdirSync(dir).filter((f) => !f.startsWith(".")).sort();
    console.log(args[0] ? `${items.length} note(s) in ${dir}` : `collections in ${P.library}`);
    for (const i of items) console.log(`  ${i}`);
    break;
  }
  case "ledger": {
    const v = verifyLedger(P.ledger);
    if (args[0] === "head") { console.log(v.ok ? v.head : `BROKEN: ${v.error}`); process.exit(v.ok ? 0 : 2); }
    console.log(v.ok ? `ledger ok: ${v.entries.length} entries, head ${v.head}` : `ledger BROKEN: ${v.error}`);
    process.exit(v.ok ? 0 : 2);
  }
  case "install": install(); break;
  case "doctor": doctor(); break;
  case "install-guards": {
    const r = spawnSync("bash", [join(HARNESS, "install-guards.sh"), process.execPath, ...args], { stdio: "inherit", env });
    process.exit(r.status ?? 1);
  }
  case "project-guard": {
    const r = spawnSync(process.execPath, [join(HARNESS, "project-guard.mjs"), ...args], { stdio: "inherit", env });
    process.exit(r.status ?? 1);
  }
  default: die(`unknown runs command: ${cmd}`);
}

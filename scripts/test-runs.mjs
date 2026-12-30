#!/usr/bin/env node
// Self-test for the runs layer and its security controls. Runs in a throwaway HOME.
import { spawnSync, execSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, existsSync, rmSync, mkdirSync, appendFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let failures = 0;
const check = (name, cond) => { if (cond) console.log(`ok   ${name}`); else { console.error(`FAIL ${name}`); failures++; } };

const HOME = mkdtempSync(join(tmpdir(), "sieve-home-"));
const mkrepo = (parent, name) => { const d = join(parent, name); mkdirSync(d, { recursive: true }); execSync("git init -q", { cwd: d }); writeFileSync(join(d, "main.py"), "print('hi')\n"); return d; };
const proj = mkrepo(join(HOME, "code"), "api");
const proj2 = mkrepo(join(HOME, "other"), "api");
const baseEnv = { ...process.env, HOME, SIEVE_GUARD_PREFIX: join(HOME, "guard-root"), SIEVE_MANAGED_SETTINGS: join(HOME, "managed", "managed-settings.json") };
delete baseEnv.SIEVE_HOME; delete baseEnv.SIEVE_CLIENT; delete baseEnv.SIEVE_ROLE;
const cli = (a, opts = {}) => spawnSync("node", [join(root, "bin/cli.js"), ...a], { cwd: opts.cwd || proj, env: { ...baseEnv, ...(opts.env || {}) }, encoding: "utf8", input: opts.input });
const hasPy = spawnSync("python3", ["--version"]).status === 0;
// Drive a human-only command through a real pseudo-terminal, as a person would.
const asHuman = (a, answer, cwd = proj) => spawnSync("python3", ["-c", `
import os, pty, sys, time
pid, fd = pty.fork()
if pid == 0:
    os.chdir(${JSON.stringify(cwd)}); os.execvpe("node", ["node", ${JSON.stringify(join(root, "bin/cli.js"))}] + sys.argv[1:], os.environ)
time.sleep(1.2); os.write(fd, (${JSON.stringify(answer)} + "\\n").encode())
out = b""
while True:
    try:
        d = os.read(fd, 4096)
        if not d: break
        out += d
    except OSError: break
_, st = os.waitpid(pid, 0); sys.stdout.write(out.decode(errors="replace")); sys.exit(os.waitstatus_to_exitcode(st))
`, ...a], { env: baseEnv, encoding: "utf8" });

// ---- install and identity
const inst = cli(["runs", "install"]);
check("runs install exits 0", inst.status === 0);
check("runs install creates no ~/.claude/agents links", !existsSync(join(HOME, ".claude", "agents")) || readdirSync(join(HOME, ".claude", "agents")).length === 0);
const runId = cli(["new-run"]).stdout.trim();
check("new-run prints a run id", /^run-\d{8}-\d{6}$/.test(runId));
const where = cli(["where"]).stdout.trim();
check("run state lives under ~/.sieve, outside the repo", where.startsWith(join(HOME, ".sieve", "state")) && where.endsWith(runId));
check("project id stored inside .git (never committed)", existsSync(join(proj, ".git", "sieve-project-id")));
check("repo has no new tracked or untracked files", execSync("git status --porcelain", { cwd: proj }).toString().trim() === "?? main.py");
cli(["new-run"], { cwd: proj2 });
const where2 = cli(["where"], { cwd: proj2 }).stdout.trim();
check("two repos with the same name get separate state", dirname(dirname(where)) !== dirname(dirname(where2)));

// ---- human-only commands refuse non-terminals
writeFileSync(join(where, "SPEC.md"), "spec\n"); writeFileSync(join(where, "PLAN.md"), "plan\n"); writeFileSync(join(where, "tasks.json"), "[]\n");
check("unapproved plan fails --check", cli(["approve", "--check", runId]).status === 2);
check("approve refuses piped input", cli(["approve", runId], { input: "approve\n" }).status !== 0);
check("decide refuses piped input", cli(["decide", "go"], { input: "decide\n" }).status !== 0);

if (hasPy) {
  const a = asHuman(["approve", runId], "approve");
  check("a person can approve in a real terminal", a.status === 0 && /approved and recorded/.test(a.stdout));
  check("approved plan passes --check", cli(["approve", "--check", runId]).status === 0);
  // Move text across a file boundary: plain concatenation would hash the same; the manifest must not.
  writeFileSync(join(where, "SPEC.md"), "spe\n"); writeFileSync(join(where, "PLAN.md"), "c\nplan\n");
  check("moving text between plan files revokes approval", cli(["approve", "--check", runId]).status === 2);
  writeFileSync(join(where, "SPEC.md"), "spec\n"); writeFileSync(join(where, "PLAN.md"), "plan\n");
  check("restoring the plan restores approval", cli(["approve", "--check", runId]).status === 0);
  // Tamper with the chain: rewrite the first entry.
  const ledger = join(HOME, ".sieve", "state", "ledger.jsonl");
  const lines = readFileSync(ledger, "utf8").trim().split("\n");
  appendFileSync(ledger, JSON.stringify({ type: "approval", project_id: "x", run_id: "y", manifest_sha256: "z", prev: "forged" }) + "\n");
  check("a forged entry breaks chain verification", cli(["ledger"]).status === 2);
  check("--check refuses when the chain is broken", cli(["approve", "--check", runId]).status === 2);
  writeFileSync(ledger, lines.join("\n") + "\n");
  check("ledger verifies again after removing the forgery", cli(["ledger"]).status === 0);
} else console.log("skip pty-driven checks (python3 not found)");

// ---- per-role settings (trifecta split, sandbox, client isolation)
const settings = (role, extra = []) => { cli(["agent", role, ...extra]); return JSON.parse(readFileSync(join(HOME, extra.includes("--client") ? `.sieve-clients/${extra[extra.indexOf("--client") + 1]}` : ".sieve", "settings", `${role}.json`), "utf8")); };
const sb = settings("builder");
check("builder: sandbox on, fails closed, no unsandboxed escape", sb.sandbox.enabled && sb.sandbox.failIfUnavailable && sb.sandbox.allowUnsandboxedCommands === false);
check("builder: no web tools", sb.permissions.deny.includes("WebFetch"));
check("workers run in dontAsk mode", sb.permissions.defaultMode === "dontAsk");
const sr = settings("researcher");
check("researcher: keeps web, cannot read the library", !sr.permissions.deny.includes("WebFetch") && sr.permissions.deny.some((r) => r.startsWith("Read(") && r.includes("library")));
check("synthesizer: no web", settings("synthesizer").permissions.deny.includes("WebFetch"));
check("non-interviewer roles cannot read personal context", sb.permissions.deny.some((r) => r.includes("CONTEXT.md")));
const sc = settings("researcher", ["--client", "acme"]);
check("client runs: isolated home and web off", sc.env.SIEVE_HOME.includes(".sieve-clients/acme") && sc.permissions.deny.includes("WebFetch"));
check("reader agent has no shell or web tools", !/tools:.*(Bash|Web)/.test(readFileSync(join(root, "harness/agents/reader.md"), "utf8")));

// ---- guard probes (doctor runs the bypass corpus)
const doc = cli(["doctor"]);
const guardLines = doc.stdout.split("\n").filter((l) => /^(ok  |FAIL) guard (deny|allow)s /.test(l));
check("doctor runs the guard bypass corpus", guardLines.length >= 20);
check("guard blocks every bypass in the corpus and allows the benign commands", guardLines.every((l) => l.startsWith("ok")));
for (const l of guardLines.filter((l) => l.startsWith("FAIL"))) console.error("     " + l);
check("doctor flags guards that are not root-installed", /FAIL guards root-installed/.test(doc.stdout));
const guard = (role, tool, input) => spawnSync("node", [join(root, "harness/guard.mjs")], { input: JSON.stringify({ tool_name: tool, tool_input: input, cwd: proj }), env: { ...baseEnv, SIEVE_ROLE: role }, encoding: "utf8" }).status;
check("guard fails closed on garbage input", spawnSync("node", [join(root, "harness/guard.mjs")], { input: "{not json", env: { ...baseEnv, SIEVE_ROLE: "builder" } }).status === 2);
check("plain sessions: Claude cannot run sieve approve", guard(undefined, "Bash", { command: "sieve approve run-1" }) === 2);
check("plain sessions: ordinary commands pass", guard(undefined, "Bash", { command: "ls -la | head" }) === 0);
check("reader may write only into inbox/processed", guard("reader", "Write", { file_path: join(where, "inbox", "processed", "n.md") }) === 0 && guard("reader", "Write", { file_path: join(where, "synthesis.md") }) === 2);
check("nobody writes the library directly", guard("synthesizer", "Write", { file_path: join(HOME, ".sieve", "library", "x", "n.md") }) === 2);

// ---- knowledge loop with quarantine and promotion
const nx = (re) => re.test(cli(["next"]).stdout);
const r3 = cli(["new-run"]).stdout.trim();
const w3 = cli(["where"]).stdout.trim();
check("next says collect on an empty run", nx(/step: collect/));
writeFileSync(join(w3, "inbox", "talk.txt"), "a talk transcript\n");
check("next says note when a source is waiting", nx(/step: note/) && nx(/talk\.txt/));
writeFileSync(join(w3, "inbox", "processed", "talk-note.md"), `---\nsource: pasted by user\nsource_file: talk.txt\nsource_sha256: pending\ningested_by_run: ${r3}\ntrust: untrusted\n---\n# note\n`);
check("next asks the person to promote reviewed notes", nx(/step: promote/));
if (hasPy) {
  const pr = asHuman(["promote", "talk-note.md", "talks"], "promote");
  check("a person can promote a note into the library", pr.status === 0 && existsSync(join(HOME, ".sieve", "library", "talks", "talk-note.md")));
  const promoted = readFileSync(join(HOME, ".sieve", "library", "talks", "talk-note.md"), "utf8");
  check("promoted note is marked reviewed with the real source hash", /trust: reviewed/.test(promoted) && !/source_sha256: pending/.test(promoted));
  check("next says synthesize after promotion", nx(/step: synthesize/));
  writeFileSync(join(w3, "synthesis.md"), "s\n"); writeFileSync(join(w3, "suggestions.md"), "x\n");
  check("next asks the person to decide", nx(/step: decide/));
  check("a person can record a decision", asHuman(["decide", "run", "the", "pilot"], "decide").status === 0);
  check("next follows the recorded decision", nx(/step: act/) && nx(/run the pilot/));
}
writeFileSync(join(w3, "inbox", "bad.txt"), "x\n");
writeFileSync(join(w3, "inbox", "processed", "bad-note.md"), "# no provenance\n");
check("promote refuses a note without provenance", cli(["promote", "bad-note.md", "talks"]).status !== 0);

// ---- handoff and recall
spawnSync("node", [join(root, "harness/handoff.mjs")], { input: JSON.stringify({ session_id: "abc123", cwd: proj }), env: { ...baseEnv, SIEVE_ROLE: "builder" } });
const rc = cli(["recall"]);
check("recall shows runs and a resume command", rc.status === 0 && rc.stdout.includes(runId) && rc.stdout.includes("sieve resume abc123 --role builder"));

// ---- root-installed guards (test mode, no sudo) and hash pinning
const ig = spawnSync("bash", [join(root, "harness/install-guards.sh"), process.execPath], { env: { ...baseEnv, SIEVE_GUARD_TEST: "1" }, encoding: "utf8" });
check("install-guards writes guard copies, hashes and managed settings", ig.status === 0 && existsSync(join(HOME, "guard-root", "hashes.txt")) && existsSync(join(HOME, "managed", "managed-settings.json")));
const managed = JSON.parse(readFileSync(join(HOME, "managed", "managed-settings.json"), "utf8"));
check("managed settings disable bypass mode and allow only managed hooks", managed.permissions.disableBypassPermissionsMode === "disable" && managed.allowManagedHooksOnly === true);
check("doctor confirms the installed guard matches its hash", /ok   root-installed guard\.mjs matches/.test(cli(["doctor"]).stdout));
appendFileSync(join(HOME, "guard-root", "guard.mjs"), "\n// tampered\n");
check("doctor catches a tampered guard", /FAIL root-installed guard\.mjs/.test(cli(["doctor"]).stdout));
const sbm = settings("builder");
check("with guards installed, sessions use managed hooks instead of package hooks", sbm.hooks === undefined);
check("install-guards refuses to overwrite managed settings it did not write", (() => { rmSync(join(HOME, "guard-root"), { recursive: true }); return spawnSync("bash", [join(root, "harness/install-guards.sh"), process.execPath], { env: { ...baseEnv, SIEVE_GUARD_TEST: "1" } }).status === 1; })());

// ---- projects never live inside Sieve
const fake = join(HOME, "somewhere", "sieve-clone");           // stands in for the user's checkout
mkdirSync(join(fake, "bin"), { recursive: true }); mkdirSync(join(fake, "harness"), { recursive: true });
writeFileSync(join(fake, "package.json"), JSON.stringify({ name: "sievekit" }));
const nested = join(fake, "my-new-project"); mkdirSync(nested); execSync("git init -q", { cwd: nested });
const plain = join(fake, "plain-folder"); mkdirSync(plain);
const link = join(HOME, "linked"); spawnSync("ln", ["-s", nested, link]);
for (const [label, dir] of [["a git repo nested in a Sieve checkout", nested], ["a plain folder in a Sieve checkout", plain], ["a symlink into a Sieve checkout", link], ["the Sieve repo itself", root], ["~/.sieve", join(HOME, ".sieve")]]) {
  const r = cli(["drill"], { cwd: dir, env: { SIEVE_ROLE: undefined } });
  check(`drill refuses ${label}`, r.status === 1 && /Projects never live inside Sieve/.test(r.stderr));
}
check("new-run refuses a nested project and writes no run state", cli(["new-run"], { cwd: nested }).status === 1 && !(existsSync(join(HOME, ".sieve", "state")) && readdirSync(join(HOME, ".sieve", "state")).some((d) => d.startsWith("my-new-project"))));
check("nothing was written into the nested repo's .git", !existsSync(join(nested, ".git", "sieve-project-id")));
check("nothing was written into the real Sieve repo's .git", !existsSync(join(root, ".git", "sieve-project-id")));
check("project-less commands still work inside a Sieve checkout", cli(["profiles"], { cwd: fake }).status === 0);

const gdeny = (role, dir) => spawnSync("node", [join(root, "harness/guard.mjs")], { input: JSON.stringify({ tool_name: "Read", tool_input: { file_path: "x" }, cwd: dir }), env: { ...baseEnv, SIEVE_ROLE: role }, encoding: "utf8" }).status;
check("guard refuses a worker whose project is inside Sieve", gdeny("builder", nested) === 2 && gdeny("reader", fake) === 2);
check("guard lets a plain human Claude Code session work on Sieve itself", gdeny("human", nested) === 0);

const made = cli(["new", "swarm-x"]);
const madeDir = join(HOME, "Projects", "swarm-x");
check("sieve new creates ~/Projects/<name> as an empty git repo", made.status === 0 && existsSync(join(madeDir, ".git")) && readdirSync(madeDir).join() === ".git");
check("sieve new prints the cd + drill next step", /cd .*swarm-x.* && sieve drill/.test(made.stdout));
check("sieve new refuses an existing folder", cli(["new", "swarm-x"]).status === 1);
check("sieve new refuses names with slashes or dots-only tricks", cli(["new", "../escape"]).status === 1 && cli(["new", "a/b"]).status === 1 && cli(["new", ".."]).status === 1);
check("sieve new refuses a projects folder inside Sieve", cli(["new", "z"], { env: { SIEVE_PROJECTS: nested } }).status === 1 && !existsSync(join(nested, "z")));
check("sieve new works from inside a Sieve checkout (it creates outside)", cli(["new", "from-clone"], { cwd: fake }).status === 0 && existsSync(join(HOME, "Projects", "from-clone", ".git")) && !existsSync(join(fake, "from-clone")));
const cx = cli(["context"], { cwd: madeDir }).stdout.trim();
check("sieve context creates a per-project file under ~/.sieve, not in the repo", cx.startsWith(join(HOME, ".sieve", "state")) && cx.endsWith("CONTEXT.md") && existsSync(cx) && readdirSync(madeDir).join() === ".git");
check("two projects get separate context files", cli(["context"], { cwd: proj }).stdout.trim() !== cx);
const gctx = (role) => spawnSync("node", [join(root, "harness/guard.mjs")], { input: JSON.stringify({ tool_name: "Read", tool_input: { file_path: cx }, cwd: madeDir }), env: { ...baseEnv, SIEVE_ROLE: role }, encoding: "utf8" }).status;
check("project context: builder and lead may read it; researcher, reader and scanner may not", gctx("builder") === 0 && gctx("lead") === 0 && gctx("researcher") === 2 && gctx("reader") === 2 && gctx("scanner") === 2);
check("a worker may not write the project context", spawnSync("node", [join(root, "harness/guard.mjs")], { input: JSON.stringify({ tool_name: "Write", tool_input: { file_path: cx, content: "x" }, cwd: madeDir }), env: { ...baseEnv, SIEVE_ROLE: "builder" }, encoding: "utf8" }).status === 2);
check("a project made by sieve new can start runs, state stays in ~/.sieve", (() => { const r = cli(["new-run"], { cwd: madeDir }); const w = cli(["where"], { cwd: madeDir }).stdout.trim(); return r.status === 0 && w.startsWith(join(HOME, ".sieve", "state")) && readdirSync(madeDir).join() === ".git"; })());

const si = settings("interviewer").sandbox.filesystem;
check("interviewer's shell may write this project's state folder (so new-run and context work) but not the ledger", si.allowWrite.length === 1 && si.allowWrite[0].includes(join(".sieve", "state")) && !si.allowWrite[0].endsWith("state") && si.denyWrite.some((d) => d.endsWith("ledger.jsonl")));
check("builder still writes only its project", settings("builder").sandbox.filesystem.allowWrite.join() === proj || settings("builder").sandbox.filesystem.allowWrite.length === 1);
// ---- sieve share (private GitHub repo, human only)
const ghdir = join(HOME, "ghstub"); mkdirSync(ghdir);
writeFileSync(join(ghdir, "gh"), `#!/bin/bash
echo "$@" >> "$GH_LOG"
case "$1 $2" in
  "repo create") git remote add origin https://example.invalid/x.git; exit 0;;
  "repo view") if [[ "$*" == *visibility* ]]; then echo "\${GH_VIS:-PRIVATE}"; else echo "me/swarm-x"; fi; exit 0;;
  "auth status") exit \${GH_AUTH_FAIL:-0};;
esac
exit 0
`, { mode: 0o755 });
baseEnv.PATH = `${ghdir}:${baseEnv.PATH}`; baseEnv.GH_LOG = join(HOME, "gh.log");
const gitc = (cwd, ...a) => spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a], { cwd, encoding: "utf8" });
check("share refuses a project with no commits", cli(["share"], { cwd: madeDir }).status === 1 && /no commits/.test(cli(["share"], { cwd: madeDir }).stderr));
gitc(madeDir, "commit", "--allow-empty", "-m", "start");
check("share refuses --public", /only creates PRIVATE/.test(cli(["share", "--public"], { cwd: madeDir }).stderr));
check("share refuses a piped (non-person) caller and creates nothing on GitHub", cli(["share"], { cwd: madeDir, input: "swarm-x\n" }).status !== 0 && !(existsSync(baseEnv.GH_LOG) && /repo create/.test(readFileSync(baseEnv.GH_LOG, "utf8"))));
const sh = asHuman(["share", "--invite", "alice,bob"], "swarm-x", madeDir);
const ghlog = existsSync(baseEnv.GH_LOG) ? readFileSync(baseEnv.GH_LOG, "utf8") : "";
check("a person can share: private repo created with --private and pushed", sh.status === 0 && /repo create swarm-x --private --source=\.? ?--remote=origin --push|repo create swarm-x --private --source=. --remote=origin --push/.test(ghlog) && !/--public/.test(ghlog));
check("share invites the named collaborators", /collaborators\/alice/.test(ghlog) && /collaborators\/bob/.test(ghlog));
check("share records itself in the ledger", /"type":"share"/.test(readFileSync(join(HOME, ".sieve", "state", "ledger.jsonl"), "utf8")));
check("share refuses a project that already has an origin", /already has an origin/.test(cli(["share"], { cwd: madeDir }).stderr));
const sec = cli(["new", "has-secret"]); const secDir = join(HOME, "Projects", "has-secret");
writeFileSync(join(secDir, ".env"), "K=1\n"); gitc(secDir, "add", "-f", ".env"); gitc(secDir, "commit", "-m", "x");
check("share refuses a repo with a committed .env", /look like secrets/.test(cli(["share"], { cwd: secDir }).stderr));
const pubDir = join(HOME, "Projects", "pub-check"); cli(["new", "pub-check"]); gitc(pubDir, "commit", "--allow-empty", "-m", "s");
baseEnv.GH_VIS = "PUBLIC";
const pub = asHuman(["share"], "pub-check", pubDir);
check("share fails loudly if GitHub reports the repo as not private", pub.status !== 0 && /not PRIVATE/.test(pub.stdout + pub.stderr));
delete baseEnv.GH_VIS;

mkdirSync(join(where, "notes"), { recursive: true }); writeFileSync(join(where, "notes", "pickup.md"), "x\n");
check("recall lists the run's notes so a new session can pick up", /notes\/ \(1\): pickup\.md/.test(cli(["recall"]).stdout));
writeFileSync(join(where, "notes", "decisions.md"), "# D\n- chose A\n");
check("recall prints pickup.md and decisions.md contents", /chose A/.test(cli(["recall"]).stdout) && /notes\/pickup\.md/.test(cli(["recall"]).stdout));
const clDir = join(HOME, "Projects", "has-claude"); cli(["new", "has-claude"]); mkdirSync(join(clDir, ".claude")); writeFileSync(join(clDir, ".claude", "settings.local.json"), "{}"); gitc(clDir, "add", "-f", ".claude/settings.local.json"); gitc(clDir, "commit", "-m", "x"); // -f: many machines gitignore it globally
check("share refuses a committed .claude/settings.local.json", /look like secrets/.test(cli(["share"], { cwd: clDir }).stderr));
const plug = join(HOME, ".sieve", "plugin");
{
  const fake = join(HOME, "fakebin-s"), log = join(HOME, "claude-args.json"); mkdirSync(fake, { recursive: true });
  writeFileSync(join(fake, "claude"), `#!${process.execPath}\nrequire("fs").writeFileSync(${JSON.stringify(log)}, JSON.stringify(process.argv.slice(2)));\n`, { mode: 0o755 });
  mkdirSync(join(plug, "skills", "deploy-and-smoke"), { recursive: true }); // left over from the older shared folder
  const start = (role) => { cli(["agent", role], { env: { PATH: `${fake}:${process.env.PATH}` } }); const a = JSON.parse(readFileSync(log, "utf8")); return { dir: a[a.indexOf("--plugin-dir") + 1], agents: Object.keys(JSON.parse(a[a.indexOf("--agents") + 1])) }; };
  const want = Object.fromEntries(JSON.parse(readFileSync(join(root, "sieve.system.json"), "utf8")).roles.map((r) => [r.name, r.skills]));
  const off = [];
  for (const [role, skills] of Object.entries(want)) {
    const got = start(role), has = readdirSync(join(got.dir, "skills")).sort().join();
    const plugin = JSON.parse(readFileSync(join(got.dir, ".claude-plugin", "plugin.json"), "utf8")).name;
    if (plugin !== "sieve" || has !== [...skills].sort().join() || got.agents.join() !== role) off.push(`${role}: skills ${has}; agents ${got.agents}`);
  }
  check(`each worker is handed only its own skills and role${off.length ? ` (${off.join(" | ")})` : ""}`, off.length === 0);
  check("the older shared skill folder is gone", !existsSync(join(plug, "skills")));
  check("starting one worker leaves another's skills in place", existsSync(join(plug, "builder", "skills", "test-driven-development", "SKILL.md")) && existsSync(join(plug, "reader", "skills", "provenance-notes", "SKILL.md")));
}
check("the skill plugin is written under ~/.sieve, not ~/.claude or the project", !existsSync(join(HOME, ".claude", "skills", "grill-me")) && !existsSync(join(proj, "skills")));
check("agents cannot write the skill plugin (sandbox)", settings("builder").sandbox.filesystem.denyWrite.some((d) => d.endsWith(join(".sieve", "plugin"))));
check("agents cannot write the skill plugin (guard)", spawnSync("node", [join(root, "harness/guard.mjs")], { input: JSON.stringify({ tool_name: "Write", tool_input: { file_path: join(plug, "builder", "skills", "ci-fix-loop", "SKILL.md"), content: "x" }, cwd: proj }), env: { ...baseEnv, SIEVE_ROLE: "builder" }, encoding: "utf8" }).status === 2);
// ---- builders may push to their GitHub origin (straight to main included), nothing else
const pushDir = join(HOME, "Projects", "push-proj"); cli(["new", "push-proj"]);
const gpush = (cmd, role = "builder") => spawnSync("node", [join(root, "harness/guard.mjs")], { input: JSON.stringify({ tool_name: "Bash", tool_input: { command: cmd }, cwd: pushDir }), env: { ...baseEnv, SIEVE_ROLE: role }, encoding: "utf8" }).status;
check("push is refused when the project has no origin", gpush("git push") === 2);
spawnSync("git", ["remote", "add", "origin", "https://github.com/khoitrn/push-proj.git"], { cwd: pushDir });
check("builder may push to origin, main included", gpush("git push") === 0 && gpush("git push origin main") === 0 && gpush("git push -u origin feature/x") === 0);
check("force, delete, mirror, tags and refspec tricks are refused", ["git push --force origin main", "git push -f", "git push --force-with-lease", "git push origin +main", "git push origin :main", "git push origin main:other", "git push --mirror", "git push --tags", "git push --delete origin main", "git push origin main extra"].every((c) => gpush(c) === 2));
check("pushing to another remote is refused", gpush("git push evil main") === 2);
check("non-builders may not push", gpush("git push", "verifier") === 2 && gpush("git push", "lead") === 2);
check("builders cannot change remotes or git config from the shell", gpush("git remote set-url origin https://evil.example/x.git") === 2 && gpush("git config remote.origin.pushurl x") === 2);
spawnSync("git", ["remote", "set-url", "--push", "origin", "https://evil.example/x.git"], { cwd: pushDir });
check("push is refused if origin's push URL is not GitHub", gpush("git push origin main") === 2);
const sbx = settings("builder").sandbox;
check("builder sandbox allows github.com and locks .git/config and hooks", sbx.network.allowedDomains.includes("github.com") && sbx.filesystem.denyWrite.some((d) => d.endsWith(join(".git", "config"))) && sbx.filesystem.denyWrite.some((d) => d.endsWith(join(".git", "hooks"))));
check("only the builder gets github.com", !settings("researcher").sandbox.network.allowedDomains.includes("github.com") && !settings("reader").sandbox.network.allowedDomains.includes("github.com"));

// ---- every block says what to do instead
const gmsg = (cmd, role = "builder", dir = pushDir) => spawnSync("node", [join(root, "harness/guard.mjs")], { input: JSON.stringify({ tool_name: "Bash", tool_input: { command: cmd }, cwd: dir }), env: { ...baseEnv, ...(role ? { SIEVE_ROLE: role } : {}) }, encoding: "utf8" });
{
  const cases = [["ls | head"], ["rm build/x"], ["curl https://example.com"], ["docker ps"], ["git push --force origin main"], ["sieve approve run-1", null], ["cat ~/.ssh/id_ed25519"]];
  const bare = cases.map(([c, r = "builder"]) => [c, gmsg(c, r)]).filter(([, r]) => r.status !== 2 || !/\nInstead: \S/.test(r.stderr)).map(([c]) => c);
  check("every block tells the agent what to do instead", bare.length === 0);
  if (bare.length) console.error("     no 'Instead:' for: " + bare.join(" | "));
  check("guarded builder blocks point to sieve trust owner", /sieve trust owner/.test(gmsg("ls | head").stderr) && /sieve trust owner/.test(gmsg("rm build/x").stderr));
}
// ---- plain sessions are not blocked for merely mentioning ~/.claude
check("plain sessions may read Claude Code memory from the shell", gmsg("cat ~/.claude/projects/x/memory/MEMORY.md", null).status === 0);
check("plain sessions still cannot touch the ledger from the shell", gmsg("cat ~/.sieve/state/ledger.jsonl", null).status === 2);

// ---- trust levels: guarded (default) or owner, set only by a person, recorded in the ledger
{
  const core = await import(join(root, "harness/core.mjs"));
  const ledger = join(HOME, ".sieve", "state", "ledger.jsonl");
  const pid = core.project(pushDir).id;
  spawnSync("git", ["remote", "set-url", "--push", "origin", "https://github.com/khoitrn/push-proj.git"], { cwd: pushDir });
  check("sieve trust shows guarded by default", /guarded/.test(cli(["trust"], { cwd: pushDir }).stdout));
  check("sieve trust owner refuses piped input", cli(["trust", "owner"], { cwd: pushDir, input: "owner\n" }).status !== 0);
  check("agents cannot run sieve trust owner", gpush("sieve trust owner") === 2 && gmsg("sieve trust owner", null).status === 2);
  check("guarded builder: rm and pipes are blocked", gpush("rm -rf build") === 2 && gpush("npm test && git push origin main") === 2);
  core.appendLedger(ledger, { type: "trust", project_id: pid, level: "owner", by: "test", ts: new Date().toISOString() });
  check("sieve trust shows owner after a person sets it", /owner/.test(cli(["trust"], { cwd: pushDir }).stdout));
  const freeCmds = ["rm -rf build", "npm test && git push origin main", "ls | head -5", "docker ps", "node -e 1", "FOO=1 npm run build", "git push --tags", "mv a b"];
  const stillBlocked = freeCmds.filter((c) => gpush(c) !== 0);
  check("owner builder: any command inside the sandbox runs without a prompt", stillBlocked.length === 0);
  if (stillBlocked.length) console.error("     blocked: " + stillBlocked.join(" | "));
  const floor = ["cat ~/.ssh/id_ed25519", "git push --force origin main", "git push -f", "git push origin +main", "git push --delete origin main", "git push origin :main", "sieve approve run-1", "sudo ls", "claude --dangerously-skip-permissions -p x", "echo x >> ~/.sieve/state/ledger.jsonl", "ls; cat ~/.aws/credentials", "git -c core.hooksPath=x commit", "git push evil main"];
  const leaked = floor.filter((c) => gpush(c) !== 2);
  check("owner builder: the floor still holds (credentials, force-push, approvals, sudo, ledger, git config, other remotes)", leaked.length === 0);
  if (leaked.length) console.error("     allowed: " + leaked.join(" | "));
  check("owner applies to the builder only", gpush("rm -rf build", "verifier") === 2);
  check("SIEVE_TRUST=guarded can force the strict level (used by doctor)", spawnSync("node", [join(root, "harness/guard.mjs")], { input: JSON.stringify({ tool_name: "Bash", tool_input: { command: "rm -rf build" }, cwd: pushDir }), env: { ...baseEnv, SIEVE_ROLE: "builder", SIEVE_TRUST: "guarded" } }).status === 2);
  check("SIEVE_TRUST cannot raise the level", (() => { const other = join(HOME, "Projects", "other-proj"); cli(["new", "other-proj"]); return spawnSync("node", [join(root, "harness/guard.mjs")], { input: JSON.stringify({ tool_name: "Bash", tool_input: { command: "rm -rf build" }, cwd: other }), env: { ...baseEnv, SIEVE_ROLE: "builder", SIEVE_TRUST: "owner" } }).status === 2; })());
  appendFileSync(ledger, "{tampered\n");
  check("a tampered ledger falls back to guarded", gpush("rm -rf build") === 2);
  if (hasPy) {
    cli(["new", "trust-broken"]);
    mkdirSync(join(HOME, "fakebin-b"), { recursive: true }); writeFileSync(join(HOME, "fakebin-b", "claude"), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
    const br = spawnSync("node", [join(root, "bin/cli.js"), "drill"], { cwd: join(HOME, "Projects", "trust-broken"), env: { ...baseEnv, PATH: `${join(HOME, "fakebin-b")}:${process.env.PATH}` }, encoding: "utf8", input: "" });
    check("a drill with a broken ledger warns instead of crashing", br.status === 0 && /ledger fails verification/.test(br.stderr));
  }
  writeFileSync(ledger, readFileSync(ledger, "utf8").split("\n").filter((l) => l && l !== "{tampered").join("\n") + "\n");
}

// ---- sieve drill asks the trust level once, at the start, in the person's terminal
if (hasPy) {
  const core = await import(join(root, "harness/core.mjs"));
  const fakeBin = join(HOME, "fakebin"); mkdirSync(fakeBin, { recursive: true });
  writeFileSync(join(fakeBin, "claude"), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
  const tEnv = { ...baseEnv, PATH: `${fakeBin}:${process.env.PATH}` };
  const drillAs = (dir, answer) => spawnSync("python3", ["-c", `
import os, pty, sys, time
pid, fd = pty.fork()
if pid == 0:
    os.chdir(${JSON.stringify(dir)}); os.execvpe("node", ["node", ${JSON.stringify(join(root, "bin/cli.js"))}, "drill"], os.environ)
time.sleep(1.2); os.write(fd, (${JSON.stringify(answer)} + "\\n").encode())
out = b""
while True:
    try:
        d = os.read(fd, 4096)
        if not d: break
        out += d
    except OSError: break
_, st = os.waitpid(pid, 0); sys.stdout.write(out.decode(errors="replace")); sys.exit(os.waitstatus_to_exitcode(st))
`], { env: tEnv, encoding: "utf8" });
  cli(["new", "trust-ask"]); const ta = join(HOME, "Projects", "trust-ask");
  const first = drillAs(ta, "2");
  check("first drill asks how much the builder should own", /how much should the builder own/i.test(first.stdout) && first.status === 0);
  const tl = () => core.trustLevel(join(HOME, ".sieve", "state", "ledger.jsonl"), core.project(ta).id, {});
  check("answering 2 sets owner in the ledger", tl() === "owner");
  const second = drillAs(ta, "");
  check("later drills show the level instead of asking again", !/how much should the builder own/i.test(second.stdout) && /owner/.test(second.stdout));
  cli(["new", "trust-quiet"]); const tq = join(HOME, "Projects", "trust-quiet");
  const quiet = spawnSync("node", [join(root, "bin/cli.js"), "drill"], { cwd: tq, env: tEnv, encoding: "utf8", input: "" });
  check("a drill without a terminal does not ask and stays guarded", quiet.status === 0 && core.trustLevel(join(HOME, ".sieve", "state", "ledger.jsonl"), core.project(tq).id, {}) === "guarded");
}
check("agents may read the trust level but not set it", gpush("sieve trust") === 0 && gpush("sieve trust owner") === 2);

check("repo still clean after everything", execSync("git status --porcelain", { cwd: proj }).toString().trim() === "?? main.py");
const pr = cli(["profiles"]);
check("all six profiles ship", readdirSync(pr.stdout.trim()).sort().join(",") === "README.md,client.md,ideas.md,media.md,research.md,sales.md,startup.md");

rmSync(HOME, { recursive: true, force: true });
console.log("");
if (failures) { console.error(`${failures} runs check(s) failed.`); process.exit(1); }
console.log("All runs self-tests passed.");

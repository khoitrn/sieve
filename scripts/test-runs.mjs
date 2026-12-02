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

check("repo still clean after everything", execSync("git status --porcelain", { cwd: proj }).toString().trim() === "?? main.py");
const pr = cli(["profiles"]);
check("all four profiles ship", readdirSync(pr.stdout.trim()).sort().join(",") === "README.md,client.md,ideas.md,research.md,startup.md");

rmSync(HOME, { recursive: true, force: true });
console.log("");
if (failures) { console.error(`${failures} runs check(s) failed.`); process.exit(1); }
console.log("All runs self-tests passed.");

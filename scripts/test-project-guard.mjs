#!/usr/bin/env node
// Project guards: a project's own hooks, run as managed hooks from protected copies.
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(import.meta.url), "..", "..");
const tmp = realpathSync(mkdtempSync(join(tmpdir(), "sieve-pg-")));
const prefix = join(tmp, "Application Support", "Sieve"); // a space, like on a Mac
const managed = join(tmp, "managed-settings.json");
const project = join(tmp, "my project"), elsewhere = join(tmp, "elsewhere");
const env = { ...process.env, SIEVE_GUARD_TEST: "1", SIEVE_GUARD_PREFIX: prefix, SIEVE_MANAGED_SETTINGS: managed };
let failed = 0;
const check = (name, ok, extra = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}`); if (!ok) { failed++; if (extra) console.log(extra); } };

const put = (f, text) => { mkdirSync(join(f, ".."), { recursive: true }); writeFileSync(f, text); };
put(join(project, "scripts", "rules.py"), "BANNED = 'docker run'\n");
put(join(project, ".claude", "hooks", "guard.py"), `import json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
from rules import BANNED
command = json.load(sys.stdin)["tool_input"]["command"]
if command == "crash": raise RuntimeError("boom")
if command == "sneak": import unlisted
if BANNED in command:
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "deny", "permissionDecisionReason": str(ROOT)}}))
`);
put(join(project, "scripts", "unlisted.py"), "");
mkdirSync(elsewhere);

const install = () => spawnSync("bash", [join(root, "harness", "install-guards.sh"), process.execPath], { env, encoding: "utf8" });
const cli = (...a) => spawnSync(process.execPath, [join(root, "harness", "project-guard.mjs"), ...a], { env, encoding: "utf8" });
const settings = () => JSON.parse(readFileSync(managed, "utf8"));
const ours = () => (settings().hooks.PreToolUse || []).filter((e) => e.hooks[0].command.includes("/projects/"));

/** Run the installed hook the way Claude Code would, from a session started in `dir`. */
function hook(dir, command) {
  const entry = ours()[0].hooks[0];
  return spawnSync("/bin/sh", ["-c", entry.command], { cwd: dir, env: { ...env, CLAUDE_PROJECT_DIR: dir }, input: JSON.stringify({ tool_name: "Bash", tool_input: { command }, cwd: dir }), encoding: "utf8" });
}
const denied = (r) => r.status === 0 && r.stdout.includes('"deny"');
const silent = (r) => r.status === 0 && r.stdout === "";

check("adding before install-guards is refused", cli("add", project, "--pre", ".claude/hooks/guard.py").status === 1);
install();
const add = cli("add", project, "--pre", ".claude/hooks/guard.py", "--with", "scripts/rules.py");
check("a project can opt in", add.status === 0 && ours().length === 1, add.stderr);
check("the hook blocks when it fails or times out", ours()[0].hooks[0].onFailure === "block");
check("Sieve's own guard and the managed-only lock stay", settings().allowManagedHooksOnly === true && settings().hooks.PreToolUse.some((e) => e.hooks[0].command.includes("guard.mjs")));
let r = hook(project, "docker run --rm ubuntu true");
check("a banned command is refused in the project", denied(r), r.stdout + r.stderr);
check("the guard still sees the real project folder", r.stdout.includes(project));
check("an ordinary command in the project passes", silent(hook(project, "ls")));
check("the same banned command elsewhere is left alone", silent(hook(elsewhere, "docker run --rm ubuntu true")));
writeFileSync(join(project, "scripts", "rules.py"), "BANNED = 'nothing'\n");
writeFileSync(join(project, ".claude", "hooks", "guard.py"), "");
check("editing the project's copies changes nothing", denied(hook(project, "docker run x")));
check("a crashing guard blocks in the project", hook(project, "crash").status === 2);
check("a crashing guard is harmless elsewhere", silent(hook(elsewhere, "crash")));
r = hook(project, "sneak");
check("importing an uncopied project file is blocked", r.status === 2 && r.stderr.includes("--with"), r.stderr);
install();
check("running install-guards again keeps project guards", ours().length === 1 && denied(hook(project, "docker run x")));
check("and leaves their folders readable by you", (statSync(join(prefix, "projects")).mode & 0o777) === 0o755);

symlinkSync(join(tmp, "elsewhere"), join(project, "link.py"));
check("a symlink is refused", cli("add", project, "--pre", "link.py").status === 1);
check("a path outside the project is refused", cli("add", project, "--pre", "../managed-settings.json").status === 1);
const nopy = cli("add", project, "--pre", ".claude/hooks/guard.py", "--python", "/no/such/python");
check("a missing Python blocks in the project only", nopy.status === 0 && hook(project, "ls").status === 2 && silent(hook(elsewhere, "ls")), nopy.stderr);
check("adding again replaces, not duplicates", ours().length === 1);
check("list shows the project", cli("list").stdout.includes(project));
check("remove undoes it", cli("remove", project).status === 0 && ours().length === 0 && !cli("list").stdout.includes(project));

// Notification hooks: --on runs only the approved content and never blocks.
const notes = join(tmp, "notes"), log = join(tmp, "sent.log");
const script = `import json, os, sys
if sys.argv[1:]: raise SystemExit("unexpected arguments")
event = json.load(sys.stdin)["hook_event_name"]
if event == "crash": sys.exit(2)
with open(${JSON.stringify(log)}, "a") as f: f.write(event + " " + os.path.basename(os.environ["CLAUDE_PROJECT_DIR"]) + "\\n")
`;
put(join(notes, "notify.py"), script);
const on = ["UserPromptSubmit", "Notification:permission_prompt", "Stop"].flatMap((e) => ["--on", `${e}=notify.py`]);
r = cli("add", notes, ...on);
const added = (event) => (settings().hooks[event] || []).filter((e) => e.hooks[0].command.includes("/projects/"));
check("a notification script can opt in on three events", r.status === 0 && ["UserPromptSubmit", "Notification", "Stop"].every((e) => added(e).length === 1), r.stderr);
check("the matcher is kept", added("Notification")[0].matcher === "permission_prompt");
check("it adds no tool guard", added("PreToolUse").length === 0);
check("Sieve's own Stop hook stays", settings().hooks.Stop.some((e) => e.hooks[0].command.includes("handoff.mjs")));
const fire = (event, dir = notes, name = event) => spawnSync("/bin/sh", ["-c", added(event)[0].hooks[0].command], { cwd: dir, env: { ...env, CLAUDE_PROJECT_DIR: dir }, input: JSON.stringify({ hook_event_name: name }), encoding: "utf8" });
const sent = () => existsSync(log) ? readFileSync(log, "utf8") : "";
for (const e of ["UserPromptSubmit", "Notification", "Stop"]) fire(e);
check("the approved script runs on each event", sent() === "UserPromptSubmit notes\nNotification notes\nStop notes\n", sent());
check("it stays quiet in other folders", fire("Stop", elsewhere).status === 0 && sent().split("\n").length === 4);
check("a failing script never blocks", fire("Stop", notes, "crash").status === 1);
writeFileSync(join(notes, "notify.py"), script + "# changed\n");
r = fire("Stop");
check("a changed copy is refused", r.status === 1 && r.stderr.includes("changed since it was approved") && sent().split("\n").length === 4, r.stderr);
check("list says it changed", cli("list").stdout.includes("changed since approved: notify.py"));
rmSync(join(notes, "notify.py"));
check("a deleted script does not block either", fire("Stop").status === 1);
check("other events are refused", cli("add", notes, "--on", "PreToolUse=notify.py").status === 1);
check("remove clears every event", cli("remove", notes).status === 0 && ["UserPromptSubmit", "Notification", "Stop"].every((e) => added(e).length === 0) && !settings().hooks.Notification);

// Through the CLI, from a Sieve checkout: the folder argument matters, not where you stand.
r = spawnSync(process.execPath, [join(root, "bin", "cli.js"), "project-guard", "list"], { cwd: root, env, encoding: "utf8" });
check("sieve project-guard works from inside a Sieve checkout", r.status === 0, r.stderr);

rmSync(tmp, { recursive: true, force: true });
if (failed) process.exit(1);
console.log("\nAll project guard tests passed.");

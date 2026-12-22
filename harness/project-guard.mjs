#!/usr/bin/env node
// `sudo sieve project-guard add <folder> --pre <script> [--stop <script>] [--with <file>]...`
//
// Managed settings switch off hooks defined inside projects. This lets the owner opt one folder
// back in: its guard scripts are copied to the protected Sieve folder and run from there as
// managed hooks. They act only in that folder. Editing the project's files changes nothing
// until the owner runs `add` again.
import { createHash } from "node:crypto";
import { chmodSync, chownSync, copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const PREFIX = process.env.SIEVE_GUARD_PREFIX || "/Library/Application Support/Sieve";
const MANAGED = process.env.SIEVE_MANAGED_SETTINGS || "/Library/Application Support/ClaudeCode/managed-settings.json";
const PROJECTS = join(PREFIX, "projects");
const sha = (s) => createHash("sha256").update(s).digest("hex");
const quote = (s) => `'${s.replaceAll("'", `'\\''`)}'`;
const die = (m) => { console.error(m); process.exit(1); };

// Loads the copied guard as if it sat in the project, so it finds the repo as before, but takes
// every module from the copies. Importing an uncopied project file fails, and so blocks.
const SHIM = `import importlib, importlib.machinery, os, sys
copies, project, script = sys.argv[1:4]
modules = sys.argv[4:]

class NoProjectImports:
    def find_spec(self, name, path=None, target=None):
        spec = importlib.machinery.PathFinder.find_spec(name, path)
        if spec and spec.origin and os.path.realpath(spec.origin).startswith(project + os.sep):
            raise ImportError(name + " is a project file that was not copied; add it with --with")
        return None

sys.dont_write_bytecode = True
for m in modules:
    sys.path.insert(0, os.path.join(copies, os.path.dirname(m)))
    importlib.import_module(os.path.splitext(os.path.basename(m))[0])
    sys.path.pop(0)
sys.meta_path.insert(0, NoProjectImports())
with open(os.path.join(copies, script), encoding="utf-8") as f:
    code = compile(f.read(), os.path.join(copies, script), "exec")
exec(code, {"__name__": "__main__", "__file__": os.path.join(project, script)})
`;

// /bin/sh is always there, so the "only in this folder" test runs even if Python is gone.
const launcher = (c) => `#!/bin/sh
project=${quote(c.project)}
here=$(dirname "$0")
inside() { case "$(cd "$1" 2>/dev/null && pwd -P)/" in "$project"/*) return 0;; *) return 1;; esac; }
inside "\${CLAUDE_PROJECT_DIR:-$PWD}" || inside "$PWD" || exit 0
case "$1" in
  pre) ${quote(c.python)} -I "$here/shim.py" "$here/files" "$project" ${quote(c.pre)} ${c.with.map(quote).join(" ")} || exit 2 ;;
${c.stop ? `  stop) ${quote(c.python)} -I "$here/shim.py" "$here/files" "$project" ${quote(c.stop)} ${c.with.map(quote).join(" ")} || exit 1 ;;\n` : ""}esac
`;

const configs = () => existsSync(PROJECTS)
  ? readdirSync(PROJECTS).sort().map((id) => ({ id, ...JSON.parse(readFileSync(join(PROJECTS, id, "config.json"), "utf8")) }))
  : [];

/** Root-owned and read-only to everyone else. */
function protect(path, mode) {
  chmodSync(path, mode);
  if (process.getuid?.() === 0) chownSync(path, 0, 0);
}

function write(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
  protect(path, 0o644);
}

/** Rewrite our entries in managed settings and our lines in hashes.txt. Everything else stays. */
function apply() {
  const settings = JSON.parse(readFileSync(MANAGED, "utf8"));
  const mine = (e) => e.hooks?.some((h) => h.command.includes(quote(PROJECTS + "/").slice(0, -1)));
  for (const event of ["PreToolUse", "SubagentStop"]) {
    const keep = (settings.hooks[event] || []).filter((e) => !mine(e));
    for (const c of configs()) {
      const run = (arg, extra) => ({ type: "command", command: `/bin/sh ${quote(join(PROJECTS, c.id, "run.sh"))} ${arg}`, ...extra });
      if (event === "PreToolUse") keep.push({ matcher: "Bash|Edit|Write|NotebookEdit", hooks: [run("pre", { onFailure: "block" })] });
      else if (c.stop) keep.push({ matcher: c.matcher, hooks: [run("stop")] });
    }
    if (keep.length) settings.hooks[event] = keep; else delete settings.hooks[event];
  }
  write(MANAGED, JSON.stringify(settings, null, 2) + "\n");

  const hashFile = join(PREFIX, "hashes.txt");
  const lines = readFileSync(hashFile, "utf8").split("\n").filter((l) => l && !l.includes("  projects/"));
  for (const c of configs()) for (const f of ["run.sh", "shim.py", ...[c.pre, c.stop, ...c.with].filter(Boolean).map((f) => `files/${f}`)])
    lines.push(`${sha(readFileSync(join(PROJECTS, c.id, f)))}  projects/${c.id}/${f}`);
  write(hashFile, lines.join("\n") + "\n");
}

function add(folder, args) {
  const project = realpathSync(resolve(folder));
  const c = { project, pre: null, stop: null, matcher: "checker", with: [], python: null };
  for (let i = 0; i < args.length; i += 2) {
    const [flag, value] = [args[i], args[i + 1]];
    if (!value) die(`${flag} needs a value`);
    if (flag === "--with") c.with.push(value);
    else if (["--pre", "--stop", "--matcher", "--python"].includes(flag)) c[flag.slice(2)] = value;
    else die(`unknown option ${flag}`);
  }
  if (!c.pre) die("--pre <script> is required");
  c.python ||= spawnSync("/bin/sh", ["-c", "command -v python3"], { encoding: "utf8" }).stdout.trim();
  if (!c.python) die("python3 not found; pass --python <path>");

  // Validate everything before copying: this runs as root and the source folder is not trusted.
  const files = [c.pre, c.stop, ...c.with].filter(Boolean);
  for (const f of files) {
    const from = join(project, f);
    if (isAbsolute(f) || relative(project, from).startsWith("..")) die(`${f}: must be a path inside ${project}`);
    if (!existsSync(from)) die(`${f}: not found`);
    if (!lstatSync(from).isFile() || realpathSync(from) !== from) die(`${f}: must be a real file, not a symlink`);
  }

  const dir = join(PROJECTS, sha(project).slice(0, 16));
  rmSync(dir, { recursive: true, force: true });
  for (const f of files) {
    const to = join(dir, "files", f);
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(join(project, f), to);
    protect(to, 0o644);
    console.log(`copied ${sha(readFileSync(to)).slice(0, 12)}  ${f}`);
  }
  write(join(dir, "shim.py"), SHIM);
  write(join(dir, "run.sh"), launcher(c));
  write(join(dir, "config.json"), JSON.stringify(c, null, 2) + "\n");
  for (let d = join(dir, "files"); d.startsWith(PROJECTS); d = dirname(d)) protect(d, 0o755);
  for (const f of files) for (let d = dirname(join(dir, "files", f)); d !== join(dir, "files"); d = dirname(d)) protect(d, 0o755);
  apply();
  console.log(`Project guard on for ${project}. Undo: sudo sieve project-guard remove ${quote(project)}`);
}

const [cmd, folder, ...rest] = process.argv.slice(2);
if (cmd === "list") {
  for (const c of configs()) console.log(`${c.project}  ${[c.pre, c.stop].filter(Boolean).join(", ")}`);
} else {
  if (!existsSync(join(PREFIX, "hashes.txt"))) die("Run `sudo sieve install-guards` first.");
  if (!process.env.SIEVE_GUARD_TEST && process.getuid?.() !== 0) die("run with sudo");
  if (cmd === "apply") apply();
  else if (cmd === "add" && folder) add(folder, rest);
  else if (cmd === "remove" && folder) {
    const path = existsSync(folder) ? realpathSync(resolve(folder)) : resolve(folder);
    rmSync(join(PROJECTS, sha(path).slice(0, 16)), { recursive: true, force: true });
    apply();
    console.log(`Project guard off for ${path}.`);
  } else die("usage: sieve project-guard add <folder> --pre <script> [--stop <script>] [--with <file>]... | remove <folder> | list");
}

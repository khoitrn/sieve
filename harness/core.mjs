// Shared core for the Sieve runs layer: paths, project identity, manifests, ledger.
// Self-contained (node built-ins only) so it can be copied to a root-owned location.
import { createHash, randomUUID } from "node:crypto";
import { execSync } from "node:child_process";
import {
  existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, statSync,
  openSync, writeSync, closeSync, renameSync, realpathSync,
} from "node:fs";
import { homedir } from "node:os";
import { join, basename, dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const HARNESS = dirname(fileURLToPath(import.meta.url));
export const sha256 = (s) => createHash("sha256").update(s).digest("hex");

// SIEVE_HOME: ~/.sieve by default; each client gets ~/.sieve-clients/<name> (S8).
export function sieveHome(env = process.env) {
  if (env.SIEVE_HOME) return env.SIEVE_HOME;
  if (env.SIEVE_CLIENT) return join(homedir(), ".sieve-clients", safeName(env.SIEVE_CLIENT));
  return join(homedir(), ".sieve");
}
export const safeName = (s) => String(s).replace(/[^A-Za-z0-9._-]/g, "_");

// Projects never live inside Sieve. A "Sieve place" is any of: the installed package, any
// checkout of the sievekit repo (found by walking up from the directory), Sieve's state
// homes, or the root-owned guard folder. A run, a drill or a builder refuses to start with
// one of those as its project, so a new project cannot be created, attached or written there.
const real = (p) => { try { return realpathSync(p); } catch { return p; } };
const within = (p, dir) => p === dir || p.startsWith(dir.endsWith(sep) ? dir : dir + sep);
function isSieveCheckout(d) {
  try {
    if (existsSync(join(d, "package.json")) && JSON.parse(readFileSync(join(d, "package.json"), "utf8")).name === "sievekit") return true;
  } catch {}
  return existsSync(join(d, "harness", "guard.mjs")) && existsSync(join(d, "bin", "cli.js"));
}
export function insideSieve(dir, env = process.env) {
  const d = real(dir);
  const places = [
    [real(join(HARNESS, "..")), "the Sieve package"],
    [real(sieveHome(env)), "Sieve's state folder"],
    [real(join(homedir(), ".sieve")), "Sieve's state folder"],
    [real(join(homedir(), ".sieve-clients")), "Sieve's client folders"],
    [real(env.SIEVE_GUARD_PREFIX || "/Library/Application Support/Sieve"), "Sieve's guard folder"],
  ];
  for (const [place, what] of places) if (within(d, place)) return `${what} (${place})`;
  for (let cur = d; ; cur = dirname(cur)) {
    if (isSieveCheckout(cur)) return `a Sieve checkout (${cur})`;
    if (dirname(cur) === cur) break;
  }
  return null;
}
export class SieveInsideError extends Error {
  constructor(dir, where) {
    super(`${dir} is inside ${where}. Projects never live inside Sieve. Create one outside it with:  sieve new <name>`);
    this.code = "SIEVE_INSIDE";
  }
}

// Project identity (S15): a UUID stored inside .git (never committed), plus the folder
// name as a readable label. Two repos named "api" no longer share state.
export function project(dir = process.cwd()) {
  let top = dir, gitDir = null;
  try {
    top = execSync("git rev-parse --show-toplevel", { cwd: dir, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
    gitDir = execSync("git rev-parse --path-format=absolute --git-common-dir", { cwd: dir, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {}
  const label = safeName(basename(top));
  let id = null;
  if (gitDir) {
    const f = join(gitDir, "sieve-project-id");
    if (existsSync(f)) id = readFileSync(f, "utf8").trim();
    else { id = randomUUID(); writeFileSync(f, id + "\n"); }
  } else {
    id = sha256(top).slice(0, 32); // not a git repo: derive from the absolute path
  }
  return { dir: top, label, id, key: `${label}-${id.slice(0, 8)}` };
}

export function paths(env = process.env, dir) {
  const home = sieveHome(env);
  const start = dir || env.SIEVE_PROJECT_DIR || env.CLAUDE_PROJECT_DIR || process.cwd();
  // Checked before project() so nothing (not even the project id file) is written inside Sieve.
  const bad = insideSieve(start, env);
  if (bad) throw new SieveInsideError(start, bad);
  const p = project(start);
  const badTop = insideSieve(p.dir, env); // a git toplevel can sit above the start directory
  if (badTop) throw new SieveInsideError(p.dir, badTop);
  const runs = join(home, "state", p.key, "runs");
  return { home, project: p, runs, context: join(home, "state", p.key, "CONTEXT.md"), ledger: join(home, "state", "ledger.jsonl"), library: join(home, "library"), receipts: join(home, "receipts") };
}

export function latestRun(runsDir) {
  if (!existsSync(runsDir)) return null;
  const all = readdirSync(runsDir).filter((d) => statSync(join(runsDir, d)).isDirectory()).sort();
  return all.length ? join(runsDir, all[all.length - 1]) : null;
}

// Manifest (S1 step 5): one "name:sha256" line per file, so moving text between files
// changes the hash, and the approval covers what will run (agents, rules, version),
// not just what was planned.
export function manifest(runDir) {
  const files = [];
  for (const f of ["SPEC.md", "PLAN.md", "tasks.json"]) {
    const p = join(runDir, f);
    if (!existsSync(p)) throw new Error(`missing ${f} in ${runDir} (finish the drill first)`);
    files.push([`run/${f}`, p]);
  }
  for (const sub of ["agents", "profiles"]) {
    const d = join(HARNESS, sub);
    if (existsSync(d)) for (const f of readdirSync(d).sort()) files.push([`${sub}/${f}`, join(d, f)]);
  }
  for (const f of ["PLATFORM.md", "LOOP.md", "guard.mjs", "core.mjs"]) {
    if (existsSync(join(HARNESS, f))) files.push([f, join(HARNESS, f)]);
  }
  let version = "unknown";
  try { version = JSON.parse(readFileSync(join(HARNESS, "..", "package.json"), "utf8")).version; } catch {}
  const lines = files.map(([n, p]) => `${n}:${sha256(readFileSync(p))}`);
  lines.push(`sievekit:${version}`);
  const text = lines.sort().join("\n") + "\n";
  return { text, hash: sha256(text) };
}

// Ledger: append-only JSON lines, each carrying the sha256 of the previous raw line.
export function readLedger(file) {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8").split("\n").filter(Boolean);
}

// Walk the whole chain (S1 step 2). Returns { ok, entries, error }.
export function verifyLedger(file) {
  const lines = readLedger(file);
  let prev = "genesis";
  const entries = [];
  for (let i = 0; i < lines.length; i++) {
    let e;
    try { e = JSON.parse(lines[i]); } catch { return { ok: false, entries, error: `line ${i + 1} is not valid JSON` }; }
    if (e.prev !== prev) return { ok: false, entries, error: `chain broken at line ${i + 1}: prev does not match` };
    entries.push(e);
    prev = sha256(lines[i]);
  }
  return { ok: true, entries, head: prev };
}

export function appendLedger(file, entry) {
  mkdirSync(dirname(file), { recursive: true });
  const v = verifyLedger(file);
  if (!v.ok) throw new Error(`ledger failed verification (${v.error}); refusing to append`);
  const line = JSON.stringify({ ...entry, prev: v.head }) + "\n";
  const fd = openSync(file, "a"); // O_APPEND: one small write is atomic
  try { writeSync(fd, line); } finally { closeSync(fd); }
  return sha256(line.trimEnd());
}

export function isApproved(file, projectId, runId, hash) {
  const v = verifyLedger(file);
  if (!v.ok) return { ok: false, why: `ledger tampered: ${v.error}` };
  const hit = v.entries.some((e) => e.type === "approval" && e.project_id === projectId && e.run_id === runId && e.manifest_sha256 === hash);
  return hit ? { ok: true } : { ok: false, why: "plan or agents changed since approval, or never approved" };
}

export function lastDecision(file, projectId, runId) {
  const v = verifyLedger(file);
  if (!v.ok) return null;
  const d = v.entries.filter((e) => e.type === "decision" && e.project_id === projectId && e.run_id === runId);
  return d.length ? d[d.length - 1].text : null;
}

// Trust level for a project: "guarded" (default) or "owner", set only by a person with
// `sieve trust`, recorded in the ledger. A broken ledger, or SIEVE_TRUST=guarded, means guarded:
// the environment can lower the level, never raise it.
export const TRUST_LEVELS = ["guarded", "owner"];
export function trustLevel(file, projectId, env = process.env) {
  if (env.SIEVE_TRUST === "guarded") return "guarded";
  const v = verifyLedger(file);
  if (!v.ok) return "guarded";
  const t = v.entries.filter((e) => e.type === "trust" && e.project_id === projectId && TRUST_LEVELS.includes(e.level));
  return t.length ? t[t.length - 1].level : "guarded";
}

export function writeJsonAtomic(file, obj) {
  const tmp = `${file}.tmp-${process.pid}`;
  writeFileSync(tmp, JSON.stringify(obj, null, 2) + "\n");
  renameSync(tmp, file);
}

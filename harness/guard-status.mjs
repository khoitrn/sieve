#!/usr/bin/env node
// SessionStart hook: one line that says whether the guard is on in this session, and if not, why.
// It only informs, it never blocks. It is installed next to the guard, so when no line appears at
// all, the guards are not installed or Claude Code did not run them.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";

const PREFIX = dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(f, "utf8");
const real = (p) => { try { return realpathSync(p); } catch { return p; } };
const under = (p, dir) => p === dir || p.startsWith(dir.endsWith(sep) ? dir : dir + sep);
const quote = (s) => `'${s.replaceAll("'", `'\\''`)}'`;

/** Do the installed files still match the hashes recorded when the owner installed them? */
function intact() {
  const lines = read(join(PREFIX, "hashes.txt")).split("\n").filter(Boolean).map((l) => l.split("  "));
  return lines.every(([hash, f]) => existsSync(join(PREFIX, f)) && createHash("sha256").update(readFileSync(join(PREFIX, f))).digest("hex") === hash);
}

/** The folders the owner opted in with `sieve project-guard add`. */
function optedIn() {
  const dir = join(PREFIX, "projects");
  return existsSync(dir) ? readdirSync(dir).map((id) => ({ files: join(dir, id, "files"), ...JSON.parse(read(join(dir, id, "config.json"))) })) : [];
}

/** Hooks a project defines for itself, as { event, command }. Claude Code skips them while the lock is on. */
function ownHooks(dir) {
  return ["settings.json", "settings.local.json"].map((f) => join(dir, ".claude", f)).filter(existsSync).flatMap((f) => {
    let hooks;
    try { hooks = JSON.parse(read(f)).hooks || {}; } catch { throw new Error(`${f} can't be read`); }
    return Object.entries(hooks).flatMap(([event, entries]) => entries.flatMap((e) => (e.hooks || []).map((h) => ({ event, command: [h.command, ...(h.args || [])].join(" ") }))));
  });
}

/** The nearest folder at or above `dir` that has Claude Code settings. Your home folder's are yours, not a project's. */
function projectOf(dir) {
  for (let d = dir; d !== dirname(d) && d !== real(homedir()); d = dirname(d))
    if (["settings.json", "settings.local.json"].some((f) => existsSync(join(d, ".claude", f)))) return d;
  return null;
}

function approvedFor(c, { event, command }) {
  const scripts = event === "PreToolUse" ? [c.pre] : event === "SubagentStop" ? [c.stop] : (c.on || []).filter((o) => o.event === event).map((o) => o.script);
  return scripts.some((s) => s && command.includes(s));
}

function projectLines(here) {
  const all = optedIn();
  const c = all.find((x) => under(here, x.project));
  if (c) {
    const off = [...new Set(ownHooks(c.project).filter((h) => !approvedFor(c, h)).map((h) => h.event))];
    const files = [...new Set([c.pre, c.stop, ...(c.on || []).map((o) => o.script), ...c.with].filter(Boolean))];
    const changed = files.filter((f) => !existsSync(join(c.project, f)) || read(join(c.project, f)) !== read(join(c.files, f)));
    return [
      c.pre ? "This project's own guard: on." : "This project has no guard of its own opted in, only notifications.",
      ...(off.length ? [`This project also has hooks that are OFF: ${off.join(", ")}. They were not opted in.`] : []),
      ...(changed.length ? [`${changed.join(", ")} changed since you approved it. Read the change, then run \`sudo sieve project-guard add\` again.`] : []),
    ];
  }
  const project = projectOf(here);
  if (project && ownHooks(project).length)
    return [`This project's own guard: OFF. ${project} has hooks, and Sieve's lock on this Mac stops them. Read its scripts, then: sudo sieve project-guard add ${quote(project)} --pre <script>`];
  // Started above an opted-in folder: its guard only acts for sessions inside it.
  return all.filter((x) => x.pre && under(x.project, here))
    .map((x) => `Project guard: OFF for ${x.project}, because this session started above it. To work there, start again: cd ${quote(x.project)} && claude`);
}

let message;
try {
  const input = JSON.parse(readFileSync(0, "utf8") || "{}");
  message = [intact() ? "Sieve guard: on." : "Sieve guard: OFF or changed. Its files don't match what was installed. Run `sieve doctor`."];
  message.push(...projectLines(real(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd())));
} catch (e) {
  message = [...(message || []), `Could not tell whether this project's guard is on: ${e.message}`];
}
const text = message.join("\n");
// systemMessage is for the person, additionalContext for the agent.
process.stdout.write(JSON.stringify({ systemMessage: text, hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: text } }));

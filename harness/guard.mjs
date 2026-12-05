#!/usr/bin/env node
// Sieve guard: a PreToolUse hook for every tool (matcher "*").
// Fail-closed: any error, unknown shape or unlisted command is denied (exit 2).
// It is a tripwire and a receipt writer, not the wall: the OS sandbox and, later, a separate
// worker user are the walls. See docs/design/runs-security.md.
import { readFileSync, appendFileSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { join, resolve, isAbsolute } from "node:path";
import { paths, latestRun, sha256 } from "./core.mjs";

const HOME = homedir();
const WORKERS = ["lead", "builder", "researcher", "scanner", "verifier", "reader", "synthesizer"];
const INTERACTIVE = ["interviewer"];
const role = process.env.SIEVE_ROLE || "human";

// Bash allowlists: a command is allowed if its tokens start with one of these prefixes.
const T = (s) => s.split(" ");
const READ_ONLY = ["ls", "cat", "head", "tail", "wc", "grep", "rg", "find", "pwd", "which"].map(T);
const GIT_READ = ["git status", "git diff", "git log", "git show"].map(T);
const SIEVE_READ = ["sieve where", "sieve next", "sieve library", "sieve recall"].map(T);
const TESTS = ["npm test", "npm run test", "pnpm test", "yarn test", "pytest", "go test", "cargo test", "make test"].map(T);
const BASH_ALLOW = {
  builder: [...READ_ONLY, ...GIT_READ, ...TESTS, ...SIEVE_READ,
    ...["git add", "git commit", "git checkout", "git switch", "git branch", "git worktree", "git stash", "git restore",
      "npm run", "npm ci", "npm install", "npx vitest", "npx jest", "npx tsc", "node", "python3", "python", "mkdir", "make"].map(T)],
  verifier: [...READ_ONLY, ...GIT_READ, ...TESTS, ...SIEVE_READ],
  lead: [...READ_ONLY, ...GIT_READ, ...SIEVE_READ],
  interviewer: [...READ_ONLY, ...GIT_READ, ...SIEVE_READ, ...["sieve new-run", "sieve profiles", "sieve context"].map(T)],
};

function out(decision, reason) {
  receipt(decision, reason);
  if (decision === "deny") { process.stderr.write(`Sieve guard blocked this: ${reason}\n`); process.exit(2); }
  if (decision === "allow") {
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "allow", permissionDecisionReason: reason } }));
  }
  process.exit(0); // "pass": let Claude Code's normal permission system decide
}

let input = {}, P = null;
function receipt(decision, reason) {
  try {
    const rec = { ts: new Date().toISOString(), role, tool: input.tool_name, input_sha256: sha256(JSON.stringify(input.tool_input ?? null)), decision, reason, project: P?.project?.key, session: input.session_id };
    mkdirSync(P.receipts, { recursive: true });
    appendFileSync(join(P.receipts, `${rec.ts.slice(0, 10)}.jsonl`), JSON.stringify(rec) + "\n");
    // A second copy in the macOS unified log, which agents cannot quietly rewrite.
    spawnSync("logger", ["-t", "sieve-guard", JSON.stringify(rec)], { stdio: "ignore", timeout: 2000 });
  } catch {}
}

const under = (p, dir) => p === dir || p.startsWith(dir.endsWith("/") ? dir : dir + "/");
const expand = (p, cwd) => { if (!p) return null; if (p.startsWith("~/")) p = join(HOME, p.slice(2)); return isAbsolute(p) ? resolve(p) : resolve(cwd, p); };

try {
  input = JSON.parse(readFileSync(0, "utf8") || "{}");
  const cwd = input.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd();
  try { P = paths(process.env, cwd); } catch (e) {
    if (e.code !== "SIEVE_INSIDE") throw e;
    // The managed hook also fires in plain Claude Code sessions. Working on Sieve itself is
    // fine for a human session (and writes nothing); any Sieve worker here is refused.
    if (role === "human") process.exit(0);
    process.stderr.write(`Sieve guard blocked this: ${e.message}\n`);
    process.exit(2);
  }
  const run = latestRun(P.runs);
  const tool = input.tool_name || "";
  const ti = input.tool_input || {};

  // Protected from reading AND writing: the ledger, Claude Code's own config, herdr's config.
  const PROTECTED = [join(P.home, "state", "ledger.jsonl"), join(HOME, ".claude"), join(HOME, ".config", "herdr")];
  // Readable (agents need the profiles, LOOP.md and agent files to do their job) but never writable.
  const WRITE_PROTECTED = ["/Library/Application Support/Sieve", "/Library/Application Support/ClaudeCode", process.env.SIEVE_HARNESS || "", join(P.home, "plugin")].filter(Boolean);
  const SECRETS = [join(HOME, ".ssh"), join(HOME, ".aws"), join(HOME, ".gnupg"), join(HOME, "Library", "Keychains"), join(HOME, ".netrc")];
  const OTHER_HOMES = [join(HOME, ".sieve"), join(HOME, ".sieve-clients")].filter((d) => !under(P.home, d) && !under(d, P.home));
  const CONTEXT = join(P.home, "CONTEXT.md"), CONTEXT_MAIN = join(HOME, ".sieve", "CONTEXT.md");
  const isWorker = WORKERS.includes(role);
  const auto = isWorker || role === "interviewer"; // roles whose allowlisted actions need no extra prompt
  const client = !!process.env.SIEVE_CLIENT;

  // ---------------- web tools (S6, S8)
  if (tool === "WebFetch" || tool === "WebSearch") {
    if (client) out("deny", "web access is off for client runs");
    if (role === "human") out("pass", "human session");
    if (role === "researcher" || role === "interviewer") out(auto ? "allow" : "pass", "web allowed for this role");
    out("deny", `${role} has no web access (it can see private data, so it must not reach the internet)`);
  }

  // ---------------- file tools
  const FILE_WRITE = ["Edit", "Write", "MultiEdit", "NotebookEdit"];
  const FILE_READ = ["Read", "Grep", "Glob", "LS"];
  if (FILE_WRITE.includes(tool) || FILE_READ.includes(tool)) {
    const target = expand(ti.file_path || ti.notebook_path || ti.path || cwd, cwd);
    const writing = FILE_WRITE.includes(tool);
    if (role === "human") {
      // Plain Claude Code sessions you are watching: only Sieve's own records are off limits.
      const HUMAN_LOCKED = [join(P.home, "state"), join(HOME, ".sieve", "state"), join(HOME, ".sieve-clients"), "/Library/Application Support/Sieve", "/Library/Application Support/ClaudeCode"];
      if (writing && HUMAN_LOCKED.some((d) => under(target, d))) out("deny", "Sieve's ledger and run state change only through the sieve CLI");
      out("pass", "human session");
    }
    if (!writing && under(target, join(HOME, ".claude", "skills"))) out(auto ? "allow" : "pass", "reading installed skills");
    if (PROTECTED.some((d) => under(target, d))) out("deny", `protected path: ${target}`);
    if (writing && WRITE_PROTECTED.some((d) => under(target, d))) out("deny", `Sieve's own files are read-only to agents: ${target}`);
    if (SECRETS.some((d) => under(target, d))) out("deny", "credentials are off limits to agents");
    if (OTHER_HOMES.some((d) => under(target, d))) out("deny", "another Sieve home (other client or personal data)");
    if ((under(target, CONTEXT) || under(target, CONTEXT_MAIN)) && role !== "interviewer") out("deny", "personal context is for the interviewer only");
    if (!writing && target === P.context && ["researcher", "reader", "scanner"].includes(role))
      out("deny", `${role} handles untrusted input, so it may not read the project context`);
    const lib = P.library;
    if (under(target, lib)) {
      if (writing) out("deny", "the library changes only through `sieve promote` (a person reviews each note)");
      if (["researcher", "reader", "scanner"].includes(role)) out("deny", `${role} may not read the library (keeps private notes away from untrusted input)`);
    }
    if (!writing) {
      if (run && under(target, join(run, "inbox")) && !["reader", "researcher", "interviewer"].includes(role) && !under(target, join(run, "inbox", "processed")))
        out("deny", "raw sources are untrusted; work from reviewed notes");
      out(auto ? "allow" : "pass", "read in scope");
    }
    // writes: each role may only write its own place
    const inRun = (...p) => run && under(target, join(run, ...p));
    const scopes = {
      builder: () => under(target, P.project.dir) && !under(target, join(P.project.dir, ".git")),
      reader: () => inRun("inbox", "processed"),
      researcher: () => inRun("inbox") && !inRun("inbox", "processed") || inRun("findings"),
      synthesizer: () => ["synthesis.md", "suggestions.md", "requests.md"].some((f) => target === join(run || "", f)),
      lead: () => target === join(run || "", "status.json") || target === join(run || "", "channel.log"),
      verifier: () => inRun("verify"),
      scanner: () => false,
      interviewer: () => ["SPEC.md", "PLAN.md", "tasks.json"].some((f) => target === join(run || "", f)) || inRun("notes") || inRun("inbox") && !inRun("inbox", "processed"),
    };
    if (scopes[role] && scopes[role]()) out(auto ? "allow" : "pass", "write in scope");
    out("deny", `${role} may not write ${target}`);
  }

  // ---------------- Bash
  if (tool === "Bash") {
    const cmd = String(ti.command ?? "");
    if (!cmd.trim()) out("deny", "empty command");
    const lower = cmd.toLowerCase();
    const mentionsProtected = ["ledger.jsonl", ".sieve/state", ".sieve-clients", "/.claude/", "/.claude ", ".config/herdr", "managed-settings", "application support/sieve", "sieve-project-id"]
      .some((s) => lower.includes(s)) || lower.endsWith("/.claude");
    const humanOnly = /\bsieve\s+(approve(?!\s+--check\s+\S+\s*$)|decide|promote|share|install-guards)\b/.test(cmd);
    if (role === "human") {
      if (humanOnly) out("deny", "approve, decide, promote and share must be typed by you in your own terminal, not run by Claude");
      if (mentionsProtected) out("deny", "that touches Sieve's protected state; use the sieve CLI");
      out("pass", "human session");
    }
    const allow = BASH_ALLOW[role];
    if (!allow) out("deny", `${role} has no shell access`);
    if (/[;&|`<>\n\r]|\$\(|\$\{/.test(cmd)) out("deny", "chained, piped, redirected or substituted commands are not allowed; run one plain command");
    const tok = cmd.trim().split(/\s+/);
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(tok[0])) out("deny", "inline environment assignments are not allowed");
    if (mentionsProtected || humanOnly) out("deny", "that touches Sieve's protected state or a human-only command");
    if ([".ssh", ".aws", ".gnupg", "keychains", ".netrc", "context.md", ".sieve/library"].some((s) => lower.includes(s)) && !(role === "interviewer" && lower.includes("context.md")))
      out("deny", "credentials, personal context and the library are not reachable from the shell");
    const BANNED = new Set(["gh", "sudo", "eval", "exec", "source", "osascript", "herdr", "claude", "curl", "wget", "nc", "ncat", "ssh", "scp", "rsync", "base64", "bash", "sh", "zsh", "fish", "chmod", "chown", "ln", "xargs", "env", "open", "security", "launchctl", "crontab", "dd", "rm", "mv", "cp", "tee", "kill", "pkill"]);
    const hit = tok.find((t) => BANNED.has(t.replace(/^.*\//, "")));
    if (hit) out("deny", `\`${hit}\` is not available to agents`);
    if (tok.some((t) => t.includes("--dangerously") || t.startsWith("--permission-mode"))) out("deny", "permission flags are not available to agents");
    const interp = tok[0].replace(/^.*\//, "");
    if (["node", "python", "python3", "perl", "ruby", "deno", "bun", "npx"].includes(interp) && tok.slice(1).some((t) => /^(-c|-e|-p|--eval|--print|-r|--require|--import|--input-type.*)$/.test(t)))
      out("deny", "inline code (-c/-e/--eval) is not allowed; write a script file and run it");
    if (interp === "find" && tok.some((t) => ["-delete", "-exec", "-execdir", "-ok", "-okdir", "-fprint", "-fprintf", "-fls"].includes(t))) out("deny", "find with actions is not allowed");
    if (tok[0] === "git" && tok.some((t) => t.startsWith("-c") || t === "--exec-path" || t.startsWith("--git-dir") || t.startsWith("--work-tree"))) out("deny", "git config overrides are not allowed");
    // Builders may push, by the user's choice, straight to main included. Allowed forms only:
    //   git push | git push [-u] origin [<branch>]
    // Never force, delete, mirror, tags, refspec rewrites, or any remote but origin, and origin's
    // push URL must be GitHub (builders cannot edit .git/config: guard + sandbox).
    if (tok[0] === "git" && tok[1] === "push") {
      if (role !== "builder") out("deny", "only builders may push");
      const args = tok.slice(2).filter((t) => t !== "-u" && t !== "--set-upstream");
      if (args.some((t) => t.startsWith("-"))) out("deny", "git push flags are not allowed (no force, delete, mirror, tags or options)");
      if (args.length > 2) out("deny", "push one branch at a time: git push origin <branch>");
      if (args[0] !== undefined && args[0] !== "origin") out("deny", "agents push only to origin");
      if (args[1] !== undefined && !/^[A-Za-z0-9][A-Za-z0-9._\/-]*$/.test(args[1])) out("deny", "push a plain branch name (no + or : refspecs)");
      const urls = spawnSync("git", ["-C", P.project.dir, "remote", "get-url", "--push", "--all", "origin"], { encoding: "utf8", timeout: 5000 });
      const list = (urls.stdout || "").split("\n").map((u) => u.trim()).filter(Boolean);
      if (urls.status !== 0 || !list.length) out("deny", "this project has no origin remote; ask the user to run sieve share");
      if (!list.every((u) => /^(https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+?(\.git)?\/?$/.test(u)))
        out("deny", `origin does not push to a GitHub repo (${list.join(", ")})`);
      out("allow", "push to the project's GitHub origin");
    }
    if (tok[0] === "sieve" && tok[1] === "approve") {
      if (!(tok.length === 4 && tok[2] === "--check")) out("deny", "agents may only run `sieve approve --check <run-id>`");
      out(auto ? "allow" : "pass", "approval check");
    }
    const ok = allow.some((pre) => pre.every((p, i) => tok[i] === p));
    if (!ok) out("deny", `\`${tok.slice(0, 2).join(" ")}\` is not on the ${role} allowlist`);
    out(auto ? "allow" : "pass", "allowlisted command");
  }

  // ---------------- everything else (Task, TodoWrite, Skill, MCP tools ...)
  if (tool.startsWith("mcp__") && isWorker) out("deny", "MCP tools are off for workers until allowlisted");
  out("pass", "not a gated tool");
} catch (e) {
  // Fail closed.
  try { process.stderr.write(`Sieve guard error (blocking): ${e.message}\n`); receipt("deny", `guard error: ${e.message}`); } catch {}
  process.exit(2);
}

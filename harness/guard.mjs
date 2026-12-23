#!/usr/bin/env node
// Sieve guard: a PreToolUse hook for every tool (matcher "*").
// Fail-closed: any error, unknown shape or unlisted command is denied (exit 2).
// It is a tripwire and a receipt writer, not the wall: the OS sandbox and, later, a separate
// worker user are the walls. See docs/design/runs-security.md.
import { readFileSync, appendFileSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { join, resolve, isAbsolute } from "node:path";
import { paths, latestRun, sha256, trustLevel } from "./core.mjs";

const HOME = homedir();
const WORKERS = ["lead", "builder", "researcher", "scanner", "verifier", "reader", "synthesizer"];
const INTERACTIVE = ["interviewer"];
const role = process.env.SIEVE_ROLE || "human";

// Bash allowlists: a command is allowed if its tokens start with one of these prefixes.
const T = (s) => s.split(" ");
const READ_ONLY = ["ls", "cat", "head", "tail", "wc", "grep", "rg", "find", "pwd", "which"].map(T);
const GIT_READ = ["git status", "git diff", "git log", "git show"].map(T);
const SIEVE_READ = ["sieve where", "sieve next", "sieve library", "sieve recall", "sieve trust"].map(T);
const TESTS = ["npm test", "npm run test", "pnpm test", "yarn test", "pytest", "go test", "cargo test", "make test"].map(T);
const BASH_ALLOW = {
  builder: [...READ_ONLY, ...GIT_READ, ...TESTS, ...SIEVE_READ,
    ...["git add", "git commit", "git checkout", "git switch", "git branch", "git worktree", "git stash", "git restore",
      "npm run", "npm ci", "npm install", "npx vitest", "npx jest", "npx tsc", "node", "python3", "python", "mkdir", "make"].map(T)],
  verifier: [...READ_ONLY, ...GIT_READ, ...TESTS, ...SIEVE_READ],
  lead: [...READ_ONLY, ...GIT_READ, ...SIEVE_READ],
  interviewer: [...READ_ONLY, ...GIT_READ, ...SIEVE_READ, ...["sieve new-run", "sieve profiles", "sieve context"].map(T)],
};

// Every block says what to do instead, so the agent (or person) is never left guessing.
function out(decision, reason, instead = "ask the person to run it in their own terminal") {
  receipt(decision, reason);
  if (decision === "deny") { process.stderr.write(`Sieve guard blocked this: ${reason}\nInstead: ${instead}\n`); process.exit(2); }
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
    process.stderr.write(`Sieve guard blocked this: ${e.message}\nInstead: work in a project outside Sieve; the person can make one with \`sieve new <name>\`\n`);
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
    if (client) out("deny", "web access is off for client runs", "work from the sources already in the run; client runs stay offline");
    if (role === "human") out("pass", "human session");
    if (role === "researcher" || role === "interviewer") out(auto ? "allow" : "pass", "web allowed for this role");
    out("deny", `${role} has no web access (it can see private data, so it must not reach the internet)`, "the researcher fetches sources; ask the lead to assign it, or work from reviewed notes");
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
      if (writing && HUMAN_LOCKED.some((d) => under(target, d))) out("deny", "Sieve's ledger and run state change only through the sieve CLI", "use the sieve CLI in your own terminal (decide, approve, trust)");
      out("pass", "human session");
    }
    if (!writing && under(target, join(HOME, ".claude", "skills"))) out(auto ? "allow" : "pass", "reading installed skills");
    if (PROTECTED.some((d) => under(target, d))) out("deny", `protected path: ${target}`, "read run state with `sieve where` or `sieve recall`; Claude Code and herdr settings are the person's");
    if (writing && WRITE_PROTECTED.some((d) => under(target, d))) out("deny", `Sieve's own files are read-only to agents: ${target}`, "describe the change in your report; the person edits Sieve");
    if (SECRETS.some((d) => under(target, d))) out("deny", "credentials are off limits to agents", "ask the person to supply what the task needs, without the secret itself");
    if (OTHER_HOMES.some((d) => under(target, d))) out("deny", "another Sieve home (other client or personal data)", "work only in this project's Sieve home");
    if ((under(target, CONTEXT) || under(target, CONTEXT_MAIN)) && role !== "interviewer") out("deny", "personal context is for the interviewer only", "work from SPEC.md and the task text");
    if (!writing && target === P.context && ["researcher", "reader", "scanner"].includes(role))
      out("deny", `${role} handles untrusted input, so it may not read the project context`, "work from the task text and the run's sources");
    const lib = P.library;
    if (under(target, lib)) {
      if (writing) out("deny", "the library changes only through `sieve promote` (a person reviews each note)", "write the note to the run's inbox/processed; the person promotes it");
      if (["researcher", "reader", "scanner"].includes(role)) out("deny", `${role} may not read the library (keeps private notes away from untrusted input)`, "work from the sources in the run's inbox");
    }
    if (!writing) {
      if (run && under(target, join(run, "inbox")) && !["reader", "researcher", "interviewer"].includes(role) && !under(target, join(run, "inbox", "processed")))
        out("deny", "raw sources are untrusted; work from reviewed notes", "read the reviewed notes in inbox/processed");
      out(auto ? "allow" : "pass", "read in scope");
    }
    // writes: each role may only write its own place
    const inRun = (...p) => run && under(target, join(run, ...p));
    const WRITES = { builder: "inside the project (not .git)", reader: "the run's inbox/processed", researcher: "the run's inbox and findings", synthesizer: "synthesis.md, suggestions.md and requests.md", lead: "status.json and channel.log", verifier: "the run's verify folder", interviewer: "SPEC.md, PLAN.md, tasks.json, notes and inbox" };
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
    out("deny", `${role} may not write ${target}`, `${role} writes only ${WRITES[role] || "nothing"}`);
  }

  // ---------------- Bash
  if (tool === "Bash") {
    const cmd = String(ti.command ?? "");
    if (!cmd.trim()) out("deny", "empty command", "send the command you meant to run");
    const lower = cmd.toLowerCase();
    // Sieve's own records: nobody but the sieve CLI touches these, at any trust level.
    const sieveState = ["ledger.jsonl", ".sieve/state", ".sieve-clients", "managed-settings", "application support/sieve", "sieve-project-id"].some((s) => lower.includes(s));
    // Claude Code and herdr config: off limits to workers; a plain session you watch may read it.
    const agentConfig = ["/.claude/", "/.claude ", ".config/herdr"].some((s) => lower.includes(s)) || lower.endsWith("/.claude");
    const humanOnly = /\bsieve\s+(?:(?:approve(?!\s+--check\s+\S+\s*$)|decide|promote|share|install-guards|project-guard)\b|trust\s+\S)/.test(cmd);
    if (role === "human") {
      if (humanOnly) out("deny", "approve, decide, promote, share and trust must be typed by you in your own terminal, not run by Claude", `type it yourself: \`${cmd.trim()}\``);
      if (sieveState) out("deny", "that reads or changes Sieve's ledger or run state directly", "use the sieve CLI: `sieve where`, `sieve recall`, `sieve ledger`");
      out("pass", "human session");
    }
    const allow = BASH_ALLOW[role];
    if (!allow) out("deny", `${role} has no shell access`, "use the file tools (Read, Grep, Glob), or leave the step for the builder");

    // Trust level: only the builder can be raised to "owner", and only by a person (sieve trust).
    const owner = role === "builder" && trustLevel(P.ledger, P.project.id) === "owner";
    const hint = role === "builder" && !owner ? " Or, if the person wants the builder to own this project fully, they can run `sieve trust owner`." : "";

    // ---- the floor: holds at every trust level
    if (sieveState || agentConfig || humanOnly)
      out("deny", "that touches Sieve's protected state or a human-only command", "ask the person to run it in their own terminal; read run state with `sieve where` or `sieve recall`");
    if ([".ssh", ".aws", ".gnupg", "keychains", ".netrc", "context.md", ".sieve/library"].some((s) => lower.includes(s)) && !(role === "interviewer" && lower.includes("context.md")))
      out("deny", "credentials, personal context and the library are not reachable from the shell", "ask the person to supply what the task needs, without the secret itself");
    if (/--dangerously|--permission-mode/.test(cmd)) out("deny", "permission flags are not available to agents", "work within the permissions you have; the person decides on more");
    // Words in command position only (first word of each command, pipe stage, substitution or
    // quoted string), so a commit message that mentions "sudo" is not mistaken for running it.
    const PREFIX = ["env", "nohup", "time", "xargs", "exec", "command", "builtin", "then", "do", "else", "if", "while", "!"];
    const words = cmd.split(/&&|\|\||[;|\n(`"'{}]|\$\(/).map((s) => s.trim().split(/\s+/)).map((ws) => {
      let i = 0;
      while (i < ws.length && (/^[A-Za-z_][A-Za-z0-9_]*=/.test(ws[i]) || PREFIX.includes(ws[i].replace(/^.*\//, "")))) i++;
      return (ws[i] || "").replace(/^.*\//, "");
    }).filter(Boolean);
    const FLOOR = {
      sudo: "agents never get root; ask the person", su: "agents never switch users; ask the person", doas: "agents never get root; ask the person",
      gh: "push with `git push origin <branch>`; the person runs gh (repos, visibility, merges by API)",
      claude: "agents do not start other agents; the lead assigns work", herdr: "agents do not drive panes; the lead assigns work",
      osascript: "ask the person to do it on their machine", security: "credentials are off limits; ask the person",
      launchctl: "ask the person to change services", crontab: "ask the person to schedule it",
      ssh: "builders reach only the project's GitHub origin, by `git push`", scp: "builders reach only the project's GitHub origin, by `git push`",
    };
    const floorHit = words.find((w) => FLOOR[w]);
    if (floorHit) out("deny", `\`${floorHit}\` is not available to agents`, FLOOR[floorHit]);
    if (/\bgit\b[^;&|\n]*\s(-c\s?\S|--exec-path|--git-dir|--work-tree)/.test(cmd)) out("deny", "git config overrides are not allowed", "run the git command without -c, --git-dir or --work-tree");
    if (/\bgit\s+(remote\s+(add|set-url|rename|remove|rm)\b|config\b)/.test(cmd)) out("deny", "remotes and git config are the person's to change", "push to the existing origin; ask the person if it needs to change");

    // Pushes, at either level: builder only, to the project's GitHub origin, never forced or deleting.
    for (const seg of cmd.split(/&&|\|\||[;|\n]/).map((s) => s.trim())) {
      const st = seg.split(/\s+/);
      if (!(st[0] === "git" && st[1] === "push")) continue;
      if (role !== "builder") out("deny", "only builders may push", "leave the push to the builder; report what is ready");
      const flags = st.slice(2).filter((t) => t.startsWith("-"));
      const pos = st.slice(2).filter((t) => !t.startsWith("-"));
      if (flags.some((f) => /^(-f|--force.*|-d|--delete|--mirror|--prune|--all)$/.test(f)))
        out("deny", "force, delete, mirror and prune pushes are not allowed", "push new commits on top: `git pull --rebase` if allowed, then `git push origin <branch>`; the person force-pushes if it must happen");
      if (!owner && flags.some((f) => f !== "-u" && f !== "--set-upstream"))
        out("deny", "git push flags are not allowed at the guarded level (only -u)", "run `git push origin <branch>`." + hint);
      if (pos.length > 2) out("deny", "push one branch at a time", "run `git push origin <branch>`");
      if (pos[0] !== undefined && pos[0] !== "origin") out("deny", "agents push only to origin", "run `git push origin <branch>`");
      if (pos[1] !== undefined && !/^[A-Za-z0-9][A-Za-z0-9._\/-]*$/.test(pos[1])) out("deny", "push a plain branch name (no + or : refspecs)", "run `git push origin <branch>`");
      const urls = spawnSync("git", ["-C", P.project.dir, "remote", "get-url", "--push", "--all", "origin"], { encoding: "utf8", timeout: 5000 });
      const list = (urls.stdout || "").split("\n").map((u) => u.trim()).filter(Boolean);
      if (urls.status !== 0 || !list.length) out("deny", "this project has no origin remote", "ask the person to run `sieve share`");
      if (!list.every((u) => /^(https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+?(\.git)?\/?$/.test(u)))
        out("deny", `origin does not push to a GitHub repo (${list.join(", ")})`, "ask the person to point origin at the project's GitHub repo");
    }
    if (/\bsieve\s+approve\b/.test(cmd) && !/^\s*sieve\s+approve\s+--check\s+\S+\s*$/.test(cmd))
      out("deny", "agents may only check approvals", "run `sieve approve --check <run-id>`; approving is the person's");

    // ---- owner: the builder may run anything else; its sandbox (project-only writes, limited network) is the wall
    if (owner) out("allow", "owner: inside the builder's sandbox");

    // ---- guarded: one plain, allowlisted command
    const tok = cmd.trim().split(/\s+/);
    if (/[;&|`<>\n\r]|\$\(|\$\{/.test(cmd))
      out("deny", "chained, piped, redirected or substituted commands are not allowed at the guarded level", "run one command per call (for example `npm test`, then `git push origin main`), or put the pipeline in a script file and run `node <file>`." + hint);
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(tok[0])) out("deny", "inline environment assignments are not allowed at the guarded level", "put it in a package.json script and run `npm run <script>`." + hint);
    const GUARDED = {
      rm: "leave deletions to the person and list them in your report", mv: "write the file at its new path with the Write tool and list the old one in your report",
      cp: "write the copy with the Write tool", tee: "write files with the Write tool", dd: "write files with the Write tool",
      curl: "builders have no internet; the researcher fetches sources", wget: "builders have no internet; the researcher fetches sources",
      nc: "builders have no internet", ncat: "builders have no internet", rsync: "write files with the Write tool",
      bash: "run the script with `node <file>`, `python3 <file>` or `npm run <script>`", sh: "run the script with `node <file>`, `python3 <file>` or `npm run <script>`",
      zsh: "run the script with `node <file>` or `npm run <script>`", fish: "run the script with `node <file>` or `npm run <script>`",
      eval: "run the command directly", exec: "run the command directly", source: "run the script directly", xargs: "run one command per file",
      env: "put settings in a package.json script", base64: "work with plain text", chmod: "leave permissions to the person", chown: "leave ownership to the person",
      ln: "leave links to the person", open: "report the file or URL for the person to open", kill: "ask the person to stop the process", pkill: "ask the person to stop the process",
    };
    const hit = tok.find((t) => GUARDED[t.replace(/^.*\//, "")]);
    if (hit) { const h = hit.replace(/^.*\//, ""); out("deny", `\`${h}\` is not available at the guarded level`, GUARDED[h] + "." + hint); }
    const interp = tok[0].replace(/^.*\//, "");
    if (["node", "python", "python3", "perl", "ruby", "deno", "bun", "npx"].includes(interp) && tok.slice(1).some((t) => /^(-c|-e|-p|--eval|--print|-r|--require|--import|--input-type.*)$/.test(t)))
      out("deny", "inline code (-c/-e/--eval) is not allowed at the guarded level", "write a script file and run `node <file>`." + hint);
    if (interp === "find" && tok.some((t) => ["-delete", "-exec", "-execdir", "-ok", "-okdir", "-fprint", "-fprintf", "-fls"].includes(t)))
      out("deny", "find with actions is not allowed", "list with plain `find`, then act on each file with the file tools." + hint);
    if (tok[0] === "sieve" && tok[1] === "approve") out(auto ? "allow" : "pass", "approval check");
    if (tok[0] === "git" && tok[1] === "push") out("allow", "push to the project's GitHub origin");
    const ok = allow.some((pre) => pre.every((p, i) => tok[i] === p));
    if (!ok) out("deny", `\`${tok.slice(0, 2).join(" ")}\` is not on the ${role} allowlist`, `use one of: ${allow.map((p) => p.join(" ")).join(", ")}.` + hint);
    out(auto ? "allow" : "pass", "allowlisted command");
  }

  // ---------------- everything else (Task, TodoWrite, Skill, MCP tools ...)
  if (tool.startsWith("mcp__") && isWorker) out("deny", "MCP tools are off for workers until allowlisted", "ask the person to allowlist the tool for this role, or finish without it");
  out("pass", "not a gated tool");
} catch (e) {
  // Fail closed.
  try { process.stderr.write(`Sieve guard error (blocking): ${e.message}\nInstead: this is a guard bug, not your mistake; ask the person to run \`sieve doctor\`\n`); receipt("deny", `guard error: ${e.message}`); } catch {}
  process.exit(2);
}

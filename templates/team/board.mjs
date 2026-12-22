#!/usr/bin/env node
// The shared job board. Plain Node 18+, no packages, no AI account.
//
//   node team/board.mjs                     show open jobs
//   node team/board.mjs new "goal" owner "done when" "limits" "budget"
//   node team/board.mjs set T-1 status=working readback="..."    (use += to add to a list)
//   node team/board.mjs brief T-1           print rules + role + job, to paste into any AI
//   node team/board.mjs check               find entries that break the rules
//
// One file per job in team/jobs/, so two teams never save over each other. An owner is any
// file in team/roles/. Its "Limit:" line says how many jobs it may work on at once.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const TEAM = dirname(fileURLToPath(import.meta.url));
const PROJECT = dirname(TEAM);
const JOBS = join(TEAM, "jobs");
const LISTS = ["key_findings", "files"];
const FIELDS = ["id", "goal", "owner", "done_when", "limits", "budget", "status", "readback", ...LISTS, "blockers", "checked_by", "next_owner", "updated"];
const STATUS = ["open", "working", "blocked", "done", "stopped"];
const LABEL = /^(verified|reported|guess): /;

const today = () => new Date().toISOString().slice(0, 10);
const path = (id) => join(JOBS, `${id}.json`);
const role = (name) => join(TEAM, "roles", `${name}.md`);
const roles = () => readdirSync(join(TEAM, "roles")).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3));
const limit = (name) => Number(/^Limit: (\d+)/m.exec(readFileSync(role(name), "utf8"))?.[1] ?? 2);

function problems(job, id) {
  if (typeof job !== "object" || !job || Object.keys(job).sort().join() !== [...FIELDS].sort().join()) return [`fields must be exactly: ${FIELDS.join(", ")}`];
  if (!LISTS.every((f) => Array.isArray(job[f]) && job[f].every((v) => typeof v === "string"))) return [`${LISTS.join(" and ")} must be lists of text`];
  const out = ["goal", "done_when", "limits", "budget"].filter((f) => !job[f]).map((f) => `${f} is empty`);
  if (job.id !== id) out.push("id must match the file name");
  if (!roles().includes(job.owner)) out.push(`owner must be one of: ${roles().join(", ")}`);
  if (!STATUS.includes(job.status)) out.push(`status must be one of: ${STATUS.join(", ")}`);
  if (["working", "done"].includes(job.status) && !job.readback) out.push("repeat the goal and done_when in readback before you start");
  if (job.status === "blocked" && !(job.blockers && job.next_owner)) out.push("say what blocks you and who can clear it (blockers, next_owner)");
  if (job.status === "done" && !job.key_findings.length) out.push("done needs key_findings");
  if (job.status === "done" && (!job.checked_by || job.checked_by === job.owner)) out.push("someone or something other than the owner must check it (checked_by)");
  if (job.key_findings.length > 5 || job.key_findings.some((k) => k.length > 240)) out.push("at most 5 key_findings of 240 characters; put the rest in a file");
  if (job.key_findings.some((k) => !LABEL.test(k))) out.push("start each key finding with verified:, reported: or guess:");
  for (const f of job.files) if (!f.startsWith("https://") && !existsSync(join(PROJECT, f))) out.push(`file not found: ${f}`);
  return out;
}

const ids = () => (existsSync(JOBS) ? readdirSync(JOBS) : []).map((f) => /^(T-(\d+))\.json$/.exec(f)).filter(Boolean).sort((a, b) => a[2] - b[2]).map((m) => m[1]);

/** Every job, plus everything wrong with the board. `change` is a job about to be saved. */
function review(change) {
  const jobs = [], bad = [];
  for (const id of new Set([...ids(), ...(change ? [change.id] : [])])) {
    try {
      const job = change?.id === id ? change : JSON.parse(readFileSync(path(id), "utf8"));
      const found = problems(job, id);
      if (found.length) bad.push(...found.map((p) => [id, p]));
      else jobs.push(job);
    } catch (e) {
      bad.push([id, `can't be read: ${e.message}`]);
    }
  }
  for (const name of roles()) {
    const n = jobs.filter((j) => j.owner === name && j.status === "working").length;
    if (n > limit(name)) bad.push([change?.owner === name ? change.id : name, `${name} has ${n} jobs working, the limit is ${limit(name)}. Finish one first`]);
  }
  return { jobs, bad };
}

function save(job, flag) {
  const bad = review(job).bad.filter(([id]) => id === job.id);
  if (bad.length) return fail(bad.map(([, p]) => p).join("\n"));
  mkdirSync(JOBS, { recursive: true });
  writeFileSync(path(job.id), JSON.stringify(job, null, 2) + "\n", { flag });
  console.log(`saved ${job.id}`);
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === "new" && args.length === 5) {
  const [goal, owner, done_when, limits, budget] = args;
  const id = `T-${Math.max(0, ...ids().map((i) => Number(i.slice(2)))) + 1}`;
  save({ id, goal, owner, done_when, limits, budget, status: "open", readback: "", key_findings: [], files: [], blockers: "", checked_by: "", next_owner: "", updated: today() }, "wx");
} else if (cmd === "set" && args.length > 1 && ids().includes(args[0])) {
  const job = JSON.parse(readFileSync(path(args[0]), "utf8"));
  const wrong = [];
  for (const a of args.slice(1)) {
    const [, field, add, value] = /^(\w+)(\+?)=(.*)$/s.exec(a) ?? [];
    if (!FIELDS.includes(field) || field === "id" || Boolean(add) !== LISTS.includes(field)) wrong.push(a);
    else if (add) job[field].push(value);
    else job[field] = value;
  }
  if (wrong.length) fail(`can't set: ${wrong.join(", ")}. Lists (${LISTS.join(", ")}) use +=, the rest use =`);
  else save({ ...job, updated: today() });
} else if (cmd === "brief" && ids().includes(args[0])) {
  const job = readFileSync(path(args[0]), "utf8");
  console.log([readFileSync(join(TEAM, "START.md"), "utf8"), readFileSync(role(JSON.parse(job).owner), "utf8"), `# Your job\n\n${job}`].join("\n"));
} else if (!cmd || cmd === "check") {
  const { jobs, bad } = review();
  if (!cmd) for (const j of jobs) if (!["done", "stopped"].includes(j.status)) console.log(`${j.id} | ${j.status} | ${j.owner} | ${j.goal}${j.blockers ? ` | ${j.blockers}` : ""}`);
  for (const [id, p] of bad) console.log(`FIX ${id}: ${p}`);
  if (!bad.length) console.log("board ok");
  process.exitCode = bad.length ? 1 : 0;
} else {
  fail('usage: board.mjs [new "goal" owner "done when" "limits" "budget" | set T-1 field=value ... | brief T-1 | check]');
}

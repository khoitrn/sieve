#!/usr/bin/env node
// Self-test for the skill standard enforced by `validate-skill.mjs --strict`.
// The standard lives in templates/skill.md and docs/design/inception-layer.md section 3.

import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const validator = join(root, "scripts/validate-skill.mjs");
const dir = mkdtempSync(join(tmpdir(), "sieve-std-"));
let failures = 0;
let n = 0;

function check(name, cond, detail = "") {
  if (cond) console.log(`ok   ${name}`);
  else {
    console.error(`FAIL ${name}${detail ? "\n     " + detail : ""}`);
    failures++;
  }
}

const FM = {
  name: "sample-skill",
  description: "Do one sample thing. Use when testing the validator.",
  version: "1.0.0",
  "trigger-phrases": "\n  - \"sample this\"",
  tags: "[testing]",
  last_reviewed: "2026-12-07",
  origin: "sieve",
};

const SECTIONS = {
  "When to use": "Use it when sampling. Not for real work.",
  Procedure: "1. Run the sample.\n2. Read the output.",
  "Exit criteria": "- The sample command exits 0.",
  "Red flags": "- \"It probably works\" means you did not run it.",
  "Forbidden actions": "- Never edit the sample fixture.",
  "Required from the person": "- Nothing.",
  "Used by": "builder, verifier",
};

function skill({ fm = {}, drop = [], sections = {}, extra = "" } = {}) {
  const f = { ...FM, ...fm };
  const head = Object.entries(f)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}: ${v}`.replace(/: \n/, ":\n"))
    .join("\n");
  const s = { ...SECTIONS, ...sections };
  const body = Object.entries(s)
    .filter(([k]) => !drop.includes(k))
    .map(([k, v]) => `## ${k}\n\n${v}\n`)
    .join("\n");
  return `---\n${head}\n---\n\n# Sample skill\n\n${body}${extra}`;
}

function validate(text, strict = true) {
  const p = join(dir, `s${n++}`, "SKILL.md");
  spawnSync("mkdir", ["-p", dirname(p)]);
  writeFileSync(p, text);
  const args = [validator, p];
  if (strict) args.push("--strict");
  return spawnSync("node", args, { encoding: "utf8" });
}

let r = validate(skill());
check("strict accepts a skill that follows the standard", r.status === 0, r.stderr);

for (const sec of ["When to use", "Procedure", "Exit criteria", "Red flags", "Forbidden actions", "Used by"]) {
  r = validate(skill({ drop: [sec] }));
  check(`strict rejects a skill missing "${sec}"`, r.status !== 0 && r.stderr.includes(sec), r.stderr);
}

r = validate(skill({ drop: ["Required from the person"] }));
check("strict allows omitting \"Required from the person\"", r.status === 0, r.stderr);

r = validate(skill({ fm: { "trigger-phrases": undefined, triggers: "\n  - \"sample this\"" } }));
check("strict rejects the old triggers field", r.status !== 0 && /trigger-phrases/.test(r.stderr), r.stderr);

r = validate(skill({ fm: { "allowed-tools": "Read, Grep", "disable-model-invocation": "true" } }));
check("strict accepts allowed-tools and disable-model-invocation: true", r.status === 0, r.stderr);

r = validate(skill({ fm: { "disable-model-invocation": "yes" } }));
check("strict rejects a non-boolean disable-model-invocation", r.status !== 0 && /disable-model-invocation/.test(r.stderr), r.stderr);

r = validate(skill({ fm: { invocation: "user" } }));
check("strict rejects the unread invocation field", r.status !== 0 && /disable-model-invocation/.test(r.stderr), r.stderr);

r = validate(skill({ fm: { version: "1.0" } }));
check("strict rejects a non-semver version", r.status !== 0 && /version/.test(r.stderr), r.stderr);

r = validate(skill({ fm: { last_reviewed: "Dec 7" } }));
check("strict rejects a malformed last_reviewed", r.status !== 0 && /last_reviewed/.test(r.stderr), r.stderr);

r = validate(skill({ extra: "\nThis is long — and uses an em dash.\n" }));
check("strict rejects em dashes", r.status !== 0 && /em dash/.test(r.stderr), r.stderr);

r = validate(skill({ extra: "\n" + "line\n".repeat(160) }));
check("strict rejects a body over 150 lines", r.status !== 0 && /150/.test(r.stderr), r.stderr);

r = validate(skill({ fm: { version: "1.0.0\n# optional fields below\n# invocation: user" } }));
check("frontmatter comment lines are ignored, not glued onto a field", r.status === 0, r.stderr);

r = validate(skill({ drop: ["Red flags"] }), false);
check("non-strict mode still accepts free-form skills", r.status === 0, r.stderr);

// The shipped catalog: every skill passes --strict, and sieve.index.json agrees with each
// SKILL.md on name, version and last_reviewed (sieve check reads staleness from the index).
r = spawnSync("node", [validator, "--all", "--strict"], { cwd: root, encoding: "utf8" });
check("shipped catalog passes --strict", r.status === 0, r.stderr.split("\n").slice(0, 5).join("\n     "));

{
  const { readFileSync, existsSync } = await import("node:fs");
  const index = JSON.parse(readFileSync(join(root, "sieve.index.json"), "utf8"));
  const field = (text, key) => (text.match(new RegExp(`^${key}:\\s*(.+)$`, "m")) || [])[1]?.trim();
  const drift = [];
  for (const e of index.skills) {
    const p = join(root, e.url);
    if (!existsSync(p)) { drift.push(`${e.name}: ${e.url} missing`); continue; }
    const t = readFileSync(p, "utf8");
    if (field(t, "name") !== e.name) drift.push(`${e.name}: name differs`);
    if (field(t, "version") !== e.version) drift.push(`${e.name}: version ${e.version} in index, ${field(t, "version")} in SKILL.md`);
    if (field(t, "last_reviewed") !== e.last_reviewed) drift.push(`${e.name}: last_reviewed differs`);
  }
  check("sieve.index.json matches every SKILL.md", drift.length === 0, drift.join("\n     "));
}

// Role wiring (sieve.system.json is generated from harness/agents/*.md): every role
// loads at least one skill, can actually load it (Skill tool), and no run role is handed
// a person-only skill.
{
  const { readFileSync } = await import("node:fs");
  const sys = JSON.parse(readFileSync(join(root, "sieve.system.json"), "utf8"));
  const personOnly = ["deploy-and-smoke"];
  const bare = sys.roles.filter((r) => r.skills.length === 0).map((r) => r.name);
  check("every role loads at least one skill", bare.length === 0, `no skills: ${bare.join(", ")}`);
  const allNames = new Set(readFileSync(join(root, "sieve.index.json"), "utf8").match(/"name": "[a-z0-9-]+"/g).map((m) => m.slice(9, -1)).filter((n) => n !== "sieve"));
  const wrong = sys.roles.flatMap((r) => {
    const body = readFileSync(join(root, r.file), "utf8").split(/^---$/m).slice(2).join("---");
    const used = new Set([...body.matchAll(/sieve:([a-z0-9-]+)|`([a-z0-9-]+)`/g)].map((m) => m[1] || m[2]).filter((n) => allNames.has(n)));
    return [...r.skills.filter((n) => !allNames.has(n)).map((n) => `${r.name} lists unknown ${n}`),
      ...[...used].filter((n) => !r.skills.includes(n)).map((n) => `${r.name} uses ${n} but is not handed it`),
      ...r.skills.filter((n) => !used.has(n)).map((n) => `${r.name} is handed ${n} but never told to use it`)];
  });
  check("each role is handed exactly the skills its instructions use", wrong.length === 0, wrong.join("; "));
  const noTool = sys.roles.filter((r) => r.skills.length && !r.tools.includes("Skill")).map((r) => r.name);
  check("every role with skills has the Skill tool", noTool.length === 0, `missing Skill: ${noTool.join(", ")}`);
  const leaked = sys.roles.filter((r) => r.skills.some((k) => personOnly.includes(k))).map((r) => r.name);
  check("no run role is given a person-only skill", leaked.length === 0, `given: ${leaked.join(", ")}`);
}

// Deterministic-first planning: plans push each guarantee to the highest enforceable rung
// (codebase shape, static analysis, tests, formal, runtime, feedback loop) before prose.
{
  const { readFileSync, existsSync } = await import("node:fs");
  const read = (p) => (existsSync(join(root, p)) ? readFileSync(join(root, p), "utf8") : "");
  const index = JSON.parse(read("sieve.index.json"));
  check("deterministic-first is indexed", index.skills.some((s) => s.name === "deterministic-first"));
  const rungs = ["Codebase shape", "Static analysis", "Testing", "Formal methods", "Runtime", "Feedback loop", "Agent judgment"];
  const skill = read("skills/planning/deterministic-first/SKILL.md");
  const missing = rungs.filter((r) => !skill.includes(r));
  check("deterministic-first names all seven rungs", skill && missing.length === 0, `missing: ${missing.join(", ")}`);
  const plans = read("skills/planning/writing-plans/SKILL.md");
  check("writing-plans requires a Guarantees table", /deterministic-first/.test(plans) && /Guarantees/.test(plans));
  check("grill-me asks which rung enforces each goal", /deterministic-first/.test(read("skills/planning/grill-me/SKILL.md")));
  check("design-doc template lists checks by rung", /Guarantees/.test(read("templates/design-doc.md")));
  check("AGENTS.md turns corrections into checks", /Corrections become checks/.test(read("AGENTS.md")));
  const agentsLines = read("AGENTS.md").split("\n").length - 1;
  check("AGENTS.md stays within 100 lines (same limit as CI)", agentsLines <= 100,
    `${agentsLines} lines: move detail into a skill or a referenced file`);
  const sys = JSON.parse(read("sieve.system.json"));
  const role = (n) => sys.roles.find((r) => r.name === n)?.skills || [];
  check("interviewer and builder load deterministic-first",
    role("interviewer").includes("deterministic-first") && role("builder").includes("deterministic-first"));
}

rmSync(dir, { recursive: true, force: true });
console.log("");
if (failures) {
  console.error(`${failures} skill-standard check(s) failed.`);
  process.exit(1);
}
console.log("All skill-standard checks passed.");

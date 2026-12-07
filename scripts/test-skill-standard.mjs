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

r = validate(skill({ fm: { "allowed-tools": "Read, Grep", invocation: "user" } }));
check("strict accepts allowed-tools and invocation: user", r.status === 0, r.stderr);

r = validate(skill({ fm: { invocation: "anyone" } }));
check("strict rejects an unknown invocation value", r.status !== 0 && /invocation/.test(r.stderr), r.stderr);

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

rmSync(dir, { recursive: true, force: true });
console.log("");
if (failures) {
  console.error(`${failures} skill-standard check(s) failed.`);
  process.exit(1);
}
console.log("All skill-standard checks passed.");

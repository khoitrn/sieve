#!/usr/bin/env node
// Validate one or more SKILL.md files against Sieve's minimal schema.
// Usage: node scripts/validate-skill.mjs <path-to-SKILL.md> [more...]
//        node scripts/validate-skill.mjs --all        (validates every skill in skills/)
//        add --strict to also enforce Sieve's skill standard (templates/skill.md):
//        required sections, trigger-phrases, disable-model-invocation, semver, dates, no em dashes,
//        body under 150 lines. The shipped catalog must pass --strict; user and
//        external skills only need the lenient check.
// Exit code 0 means all valid, 1 means at least one failure. This is the
// mechanical gate for the staging lane: uploads pass through here before the catalog.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const RESERVED = ["anthropic", "claude"];
const MAX_NAME = 64;
const MAX_DESC = 1024;
const MAX_BODY_LINES = 500;
const STRICT_MAX_BODY_LINES = 150;
const REQUIRED_SECTIONS = ["When to use", "Procedure", "Exit criteria", "Red flags", "Forbidden actions", "Used by"];
const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function strictErrors(fm, body) {
  const errors = [];
  const headings = [...body.matchAll(/^##\s+(.+?)\s*$/gm)].map((m) => m[1].toLowerCase());
  for (const sec of REQUIRED_SECTIONS) {
    if (!headings.some((h) => h.startsWith(sec.toLowerCase()))) errors.push(`missing section "## ${sec}"`);
  }
  if ("triggers" in fm) errors.push("use trigger-phrases, not triggers (other agents read triggers as invocation control)");
  if (!fm["trigger-phrases"]) errors.push("missing field: trigger-phrases");
  if ("invocation" in fm) errors.push("invocation is not read by any agent; use disable-model-invocation: true for person-only skills");
  if ("disable-model-invocation" in fm && !["true", "false"].includes(fm["disable-model-invocation"])) errors.push("disable-model-invocation must be true or false");
  if (!SEMVER_RE.test(fm.version || "")) errors.push("version must be semver, e.g. 1.2.0");
  if (!DATE_RE.test(fm.last_reviewed || "")) errors.push("last_reviewed must be YYYY-MM-DD");
  if (!fm.origin) errors.push("missing field: origin");
  const lines = body.trim().split("\n").length;
  if (lines > STRICT_MAX_BODY_LINES) errors.push(`body is ${lines} lines, over the strict ${STRICT_MAX_BODY_LINES} limit`);
  if (/\u2014/.test(body) || /\u2014/.test(fm.description || "")) errors.push("contains an em dash; use a comma, colon, period or parentheses");
  return errors;
}

function parseFrontmatter(text) {
  if (!text.startsWith("---")) return { error: "missing frontmatter block" };
  const end = text.indexOf("\n---", 3);
  if (end === -1) return { error: "unterminated frontmatter block" };
  const raw = text.slice(3, end).trim();
  const body = text.slice(end + 4);
  const fm = {};
  let key = null;
  for (const line of raw.split("\n")) {
    if (/^\s*#/.test(line)) continue; // YAML comment
    const m = line.match(/^([a-zA-Z_-]+):\s*(.*)$/);
    if (m) {
      key = m[1];
      const val = m[2].trim();
      fm[key] = val === "" || val === ">" || val === "|" ? "" : val.replace(/^["']|["']$/g, "");
    } else if (key && line.trim()) {
      fm[key] = (fm[key] ? fm[key] + " " : "") + line.trim().replace(/^-\s*/, "");
    }
  }
  return { fm, body };
}

function validate(path, strict = false) {
  const errors = [];
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return [`cannot read ${path}`];
  }
  const { fm, body, error } = parseFrontmatter(text);
  if (error) return [`${path}: ${error}`];

  const name = fm.name;
  if (!name) errors.push("missing required field: name");
  else {
    if (name.length > MAX_NAME) errors.push(`name exceeds ${MAX_NAME} chars`);
    if (!NAME_RE.test(name)) errors.push("name must be lowercase words joined by hyphens");
    if (RESERVED.some((r) => name.includes(r))) errors.push(`name uses a reserved word (${RESERVED.join(", ")})`);
  }

  const desc = fm.description;
  if (!desc) errors.push("missing required field: description");
  else if (desc.length > MAX_DESC) errors.push(`description exceeds ${MAX_DESC} chars`);

  const bodyLines = body.split("\n").length;
  if (bodyLines > MAX_BODY_LINES) errors.push(`body is ${bodyLines} lines, over the ${MAX_BODY_LINES} limit; split into references/`);

  if (strict) errors.push(...strictErrors(fm, body));

  return errors.map((e) => `${path}: ${e}`);
}

function findSkills(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) out.push(...findSkills(p));
    else if (entry === "SKILL.md") out.push(p);
  }
  return out;
}

const rawArgs = process.argv.slice(2);
const strict = rawArgs.includes("--strict");
const args = rawArgs.filter((a) => a !== "--strict");
let targets = args;
if (args.includes("--all") || (strict && args.length === 0)) {
  targets = findSkills("skills");
}
if (targets.length === 0) {
  console.error("usage: validate-skill.mjs <SKILL.md> [...] | --all [--strict]");
  process.exit(1);
}

let failures = 0;
const seen = new Map();
for (const path of targets) {
  const errs = validate(path, strict);
  // duplicate-name check across the batch
  try {
    const { fm } = parseFrontmatter(readFileSync(path, "utf8"));
    if (fm && fm.name) {
      if (seen.has(fm.name)) errs.push(`${path}: duplicate skill name "${fm.name}" (also in ${seen.get(fm.name)})`);
      else seen.set(fm.name, path);
    }
  } catch {}

  if (errs.length) {
    failures++;
    for (const e of errs) console.error("FAIL " + e);
  } else {
    console.log("OK   " + relative(process.cwd(), path));
  }
}

if (failures) {
  console.error(`\n${failures} skill(s) failed validation.`);
  process.exit(1);
}
console.log(`\nAll ${targets.length} skill(s) valid.`);

#!/usr/bin/env node
// Fails when the files that enforce Sieve's security change, or when a basic rule is broken.
// See docs/reference/security-checks.md. `--update` records an intentional change; the owner reviews that diff.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(import.meta.url), "..", "..");
const read = (f) => readFileSync(join(root, f), "utf8");
const baselineFile = "scripts/security-baseline.json";
const workflows = readdirSync(join(root, ".github/workflows")).sort().map((f) => `.github/workflows/${f}`);
const protectedFiles = [
  ".github/CODEOWNERS", ...workflows,
  "harness/core.mjs", "harness/guard.mjs", "harness/guard-status.mjs", "harness/handoff.mjs", "harness/install-guards.sh", "harness/project-guard.mjs", "scripts/test-project-guard.mjs",
  "scripts/security-check.mjs", "scripts/security-scan.mjs", "scripts/test-security.mjs", "scripts/test-runs.mjs",
  "templates/team/hooks/pre-commit",
];
const hash = (f) => createHash("sha256").update(read(f).replace(/\r\n/g, "\n")).digest("hex");
const present = protectedFiles.filter((f) => existsSync(join(root, f)));

if (process.argv.includes("--update")) {
  writeFileSync(join(root, baselineFile), JSON.stringify(Object.fromEntries(present.map((f) => [f, hash(f)])), null, 2) + "\n");
  console.log(`Recorded ${present.length} protected files in ${baselineFile}.`);
  process.exit(0);
}

const problems = [];
const baseline = existsSync(join(root, baselineFile)) ? JSON.parse(read(baselineFile)) : {};

for (const f of new Set([...protectedFiles, ...Object.keys(baseline)])) {
  if (!existsSync(join(root, f))) problems.push(`${f} is missing`);
  else if (!baseline[f]) problems.push(`${f} is not in the baseline`);
  else if (baseline[f] !== hash(f)) problems.push(`${f} changed`);
}

for (const f of workflows) {
  const text = read(f);
  if (!/^permissions:/m.test(text)) problems.push(`${f}: needs a top-level permissions block`);
  if (/write-all/.test(text)) problems.push(`${f}: write-all gives a workflow every permission`);
  for (const [, ref] of text.matchAll(/^\s*(?:-\s+)?uses:\s*([^\s#]+)/gm))
    if (!ref.startsWith("./") && !/@[0-9a-f]{40}$/.test(ref)) problems.push(`${f}: pin ${ref} to a full commit hash`);
}

const pkg = JSON.parse(read("package.json"));
for (const s of ["preinstall", "install", "postinstall", "prepare"])
  if (pkg.scripts?.[s]) problems.push(`package.json: ${s} would run code on every install`);
if (Object.keys({ ...pkg.dependencies, ...pkg.devDependencies, ...pkg.optionalDependencies }).length)
  problems.push("package.json: Sieve ships with no dependencies");

const installer = read("harness/install-guards.sh");
for (const line of ['"disableBypassPermissionsMode": "disable"', '"allowManagedHooksOnly": true'])
  if (!installer.includes(line)) problems.push(`harness/install-guards.sh: must keep ${line}`);

if (problems.length) {
  console.error(problems.map((p) => `FAIL ${p}`).join("\n"));
  console.error("\nIf a file change is intended, run `node scripts/security-check.mjs --update` and have the owner review it.");
  process.exit(1);
}
console.log(`Security check passed: ${present.length} protected files unchanged, rules hold.`);

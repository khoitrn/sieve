#!/usr/bin/env node
// Proves the security check actually catches tampering: each case breaks a copy of the repo.
import { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(import.meta.url), "..", "..");
let failed = 0;

function run(dir, ...args) {
  return spawnSync("node", [join(dir, "scripts", "security-check.mjs"), ...args], { encoding: "utf8" });
}

function expect(name, wantCode, wantText, tamper) {
  const dir = mkdtempSync(join(tmpdir(), "sieve-sec-"));
  for (const f of [".github", "harness", "scripts", "templates", "package.json"]) cpSync(join(root, f), join(dir, f), { recursive: true });
  tamper(dir);
  const r = run(dir);
  const ok = r.status === wantCode && (r.stdout + r.stderr).includes(wantText);
  console.log(`${ok ? "ok  " : "FAIL"} ${name}`);
  if (!ok) { failed++; console.log(r.stdout + r.stderr); }
  rmSync(dir, { recursive: true, force: true });
}

const edit = (dir, f, from, to) => writeFileSync(join(dir, f), readFileSync(join(dir, f), "utf8").replace(from, to));
const rebase = (dir) => run(dir, "--update");

expect("a clean copy passes", 0, "passed", () => {});
expect("an edited guard is caught", 1, "harness/guard.mjs changed", (d) => appendFileSync(join(d, "harness/guard.mjs"), "\n// weaker\n"));
expect("a new workflow is caught", 1, "extra.yml is not in the baseline", (d) => writeFileSync(join(d, ".github/workflows/extra.yml"), "permissions:\n  contents: read\n"));
expect("a deleted owner file is caught", 1, ".github/CODEOWNERS is missing", (d) => rmSync(join(d, ".github/CODEOWNERS")));
// The rules below must hold even when someone refreshes the baseline.
expect("an unpinned action is caught", 1, "full commit hash", (d) => { edit(d, ".github/workflows/validate.yml", /checkout@[0-9a-f]{40}/, "checkout@v4"); rebase(d); });
expect("a workflow with no permissions block is caught", 1, "permissions", (d) => { edit(d, ".github/workflows/validate.yml", /^permissions:$/m, "x-permissions:"); rebase(d); });
expect("write-all permissions are caught", 1, "write-all", (d) => { edit(d, ".github/workflows/validate.yml", /^permissions:\n  contents: read$/m, "permissions: write-all"); rebase(d); });
expect("an install script is caught", 1, "postinstall", (d) => edit(d, "package.json", '"test":', '"postinstall": "node x.js",\n    "test":'));
expect("a new dependency is caught", 1, "no dependencies", (d) => edit(d, "package.json", '"engines"', '"dependencies": { "left-pad": "1.0.0" },\n  "engines"'));
expect("dropping the bypass lock is caught", 1, "disableBypassPermissionsMode", (d) => { edit(d, "harness/install-guards.sh", '"disableBypassPermissionsMode": "disable",', ""); rebase(d); });

if (failed) process.exit(1);
console.log("\nAll security self-tests passed.");

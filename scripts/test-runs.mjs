#!/usr/bin/env node
// Self-test for the runs layer: state stays outside the repo, approval needs a person,
// the ledger check follows the plan hash, the guard blocks agents, recall rebuilds state.
import { spawnSync, execSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readdirSync, appendFileSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let failures = 0;
const check = (name, cond) => { if (cond) console.log(`ok   ${name}`); else { console.error(`FAIL ${name}`); failures++; } };

const home = mkdtempSync(join(tmpdir(), "sieve-home-"));
const proj = mkdtempSync(join(tmpdir(), "sieve-proj-"));
execSync("git init -q", { cwd: proj });
writeFileSync(join(proj, "main.py"), "print('hi')\n");
const env = { ...process.env, SIEVE_HOME: home };
const cli = (a, input) => spawnSync("node", [join(root, "bin/cli.js"), ...a], { cwd: proj, env, encoding: "utf8", input });

const nr = cli(["new-run"]);
check("new-run exits 0", nr.status === 0);
const runId = nr.stdout.trim();
check("new-run prints a run id", /^run-\d{8}-\d{6}$/.test(runId));
const where = cli(["where"]).stdout.trim();
check("where points into SIEVE_HOME", where.startsWith(home) && where.endsWith(runId));
check("project repo stays clean", readdirSync(proj).sort().join(",") === ".git,main.py");

writeFileSync(join(where, "SPEC.md"), "spec\n");
writeFileSync(join(where, "PLAN.md"), "plan\n");
writeFileSync(join(where, "tasks.json"), "[]\n");
check("unapproved plan fails --check", cli(["approve", "--check", runId]).status === 2);
check("approve refuses piped input (no person)", cli(["approve", runId], "approve\n").status === 1);

const hash = createHash("sha256").update("spec\nplan\n[]\n").digest("hex");
const projName = proj.split("/").pop();
appendFileSync(join(home, "state", "ledger.jsonl"), `{"project":"${projName}","run_id":"${runId}","plan_sha256":"${hash}","approver":"test"}\n`);
check("approved plan passes --check", cli(["approve", "--check", runId]).status === 0);
writeFileSync(join(where, "PLAN.md"), "plan edited\n");
check("editing the plan revokes approval", cli(["approve", "--check", runId]).status === 2);

const guard = (c) => spawnSync("bash", [join(root, "harness/hooks/guard.sh")], { input: JSON.stringify({ tool_input: { command: c } }), encoding: "utf8" }).status;
check("guard blocks an agent approving", guard(`sieve approve ${runId}`) === 2);
check("guard allows --check", guard(`sieve approve --check ${runId}`) === 0);
check("guard blocks ledger writes", guard(`echo x >> ~/.sieve/state/ledger.jsonl`) === 2);
check("guard blocks git push", guard("git push origin main") === 2);
check("guard allows ordinary commands", guard("ls -la") === 0);

spawnSync("bash", [join(root, "harness/hooks/handoff.sh")], { input: '{"session_id":"abc123"}', env: { ...env, CLAUDE_PROJECT_DIR: proj } });
const rc = cli(["recall"]);
check("recall exits 0", rc.status === 0);
check("recall shows the run", rc.stdout.includes(runId));
check("recall shows a resume command", rc.stdout.includes("sieve resume abc123"));
check("project repo still clean after a full run", readdirSync(proj).sort().join(",") === ".git,main.py");

const nx = (re) => re.test(cli(["next"]).stdout);
check("next says collect on an empty run", nx(/step: collect/));
writeFileSync(join(where, "inbox", "talk.txt"), "a talk transcript\n");
check("next says note when a source is waiting", nx(/step: note/) && nx(/talk\.txt/));
execSync(`mv "${join(where, "inbox", "talk.txt")}" "${join(where, "inbox", "done", "talk.txt")}"`);
check("next says synthesize once sources are noted", nx(/step: synthesize/));
writeFileSync(join(where, "synthesis.md"), "s\n");
check("next says suggest after synthesis", nx(/step: suggest/));
writeFileSync(join(where, "suggestions.md"), "x\n");
check("next asks the person to decide", nx(/step: decide/));
check("library lists collections", cli(["library"]).status === 0);
check("project repo still clean after the loop", readdirSync(proj).sort().join(",") === ".git,main.py");

const pr = cli(["profiles"]);
check("profiles command exits 0", pr.status === 0);
const profs = readdirSync(pr.stdout.trim()).sort().join(",");
check("all four profiles ship", profs === "README.md,client.md,ideas.md,research.md,startup.md");

rmSync(home, { recursive: true, force: true });
rmSync(proj, { recursive: true, force: true });
console.log("");
if (failures) { console.error(`${failures} runs check(s) failed.`); process.exit(1); }
console.log("All runs self-tests passed.");

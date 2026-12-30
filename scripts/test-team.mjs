#!/usr/bin/env node
// Self-test for `sieve team`: a fresh folder and an existing project both get a working
// team that runs from a plain terminal, with no AI account and no Sieve install.
import { spawnSync } from "node:child_process";
import { mkdtempSync, existsSync, rmSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let failures = 0;
const check = (name, ok) => { console.log(`${ok ? "ok  " : "FAIL"} ${name}`); if (!ok) failures++; };
const node = (cwd, ...args) => spawnSync("node", args, { cwd, encoding: "utf8" });
const sieve = (cwd, ...args) => node(cwd, join(root, "bin/cli.js"), ...args);
const read = (dir, f) => readFileSync(join(dir, f), "utf8");

const fresh = mkdtempSync(join(tmpdir(), "sieve-team-"));
const old = mkdtempSync(join(tmpdir(), "sieve-team-old-"));
try {
  check("team sets up a fresh folder", sieve(fresh, "team").status === 0);
  for (const f of ["AGENTS.md", "CLAUDE.md", "GEMINI.md", "HANDOFF.md", "team/START.md", "team/models.md", "team/board.mjs", "team/hooks/pre-commit", "team/roles/master-plan.md"]) check(`fresh folder has ${f}`, existsSync(join(fresh, f)));
  for (const f of ["CLAUDE.md", "GEMINI.md"]) check(`${f} is only a pointer to AGENTS.md`, read(fresh, f).includes("AGENTS.md") && read(fresh, f).split("\n").length <= 4);

  check("the Sales role is the sales profile, word for word", read(fresh, "team/roles/sales.md") === readFileSync(join(root, "harness/profiles/sales.md"), "utf8"));
  check("templates hold no second Sales file", !existsSync(join(root, "templates/team/roles/sales.md")));

  // Neutral: model and vendor names live only in the model table.
  const vendors = /claude|codex|antigravity|gemini|openai|anthropic|\bgpt|opus|sonnet|haiku/i;
  for (const f of ["AGENTS.md", "HANDOFF.md", "team/START.md", "team/board.mjs", ...readdirSync(join(fresh, "team/roles")).map((r) => `team/roles/${r}`)]) check(`${f} names no vendor`, !vendors.test(read(fresh, f)));

  // The board, run straight from the project with plain node.
  const board = (...a) => node(fresh, "team/board.mjs", ...a);
  const set = (...a) => board("set", "T-1", ...a).status;
  check("a job needs a goal", board("new", "", "sales", "20 rows", "no contact", "1 hour").status === 1);
  check("an unknown owner is refused", board("new", "Find 20 buyers", "nobody", "20 rows", "no contact", "1 hour").status === 1);
  check("a job can be made", board("new", "Find 20 buyers", "sales", "20 rows", "no contact", "1 hour").status === 0);
  check("the list shows it", board().stdout.includes("T-1 | open | sales | Find 20 buyers"));
  check("no work before the read-back", set("status=working") === 1);
  check("a refused change is not saved", JSON.parse(read(fresh, "team/jobs/T-1.json")).status === "open");
  check("work starts after the read-back", set("status=working", "readback=20 buyers, with links") === 0);
  check("findings need a label", set("key_findings+=20 found") === 1);
  check("nobody checks their own work", set("status=done", "key_findings+=verified: 20 found", "checked_by=sales") === 1);
  check("a blocked job says who can clear it", set("status=blocked") === 1);
  check("files must exist", set("files+=gone.csv") === 1);
  check("unknown fields are refused", set("mood=great") === 1);
  check("done after someone else checks", set("status=done", "key_findings+=verified: 20 found", "checked_by=skeptic") === 0);
  board("new", "Test A", "technical", "a", "b", "c"); board("new", "Test B", "technical", "a", "b", "c");
  board("set", "T-2", "status=working", "readback=a");
  check("work-in-progress limit holds", board("set", "T-3", "status=working", "readback=a").status === 1);
  check("sieve board is the same board", sieve(fresh, "board").stdout === board().stdout);
  const brief = board("brief", "T-2").stdout;
  check("brief holds the rules, the role and the job", ["# Team rules", "# Technical", '"goal": "Test A"'].every((t) => brief.includes(t)));
  check("board check passes", board("check").status === 0);
  writeFileSync(join(fresh, "team/jobs/T-9.json"), "{ broken");
  check("board check catches a broken file", board("check").status === 1);
  rmSync(join(fresh, "team/jobs/T-9.json"));

  // Setting up twice, or over existing work, loses nothing.
  sieve(fresh, "team");
  check("running it again keeps the jobs", board().stdout.includes("T-2 | working"));
  check("running it again adds the AGENTS.md block once", read(fresh, "AGENTS.md").split("sieve:team:start").length === 2);
  writeFileSync(join(old, "AGENTS.md"), "# My rules\nUse tabs.\n");
  writeFileSync(join(old, "CLAUDE.md"), "Be nice.\n");
  check("team sets up an existing project", sieve(old, "team").status === 0);
  check("existing rules are kept and the team is added", read(old, "AGENTS.md").startsWith("# My rules\nUse tabs.\n") && read(old, "AGENTS.md").includes("team/START.md"));
  check("an existing CLAUDE.md is kept and points to AGENTS.md", read(old, "CLAUDE.md").startsWith("Be nice.\n") && read(old, "CLAUDE.md").includes("@AGENTS.md"));
} finally {
  rmSync(fresh, { recursive: true, force: true });
  rmSync(old, { recursive: true, force: true });
}
if (failures) { console.error(`\n${failures} team test(s) failed`); process.exit(1); }
console.log("\nAll team tests passed.");

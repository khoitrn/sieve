#!/usr/bin/env node
// Stop / SessionEnd hook: record the session ID in the newest run so `sieve recall` can resume it.
// This is a convenience note written on the agent's behalf; receipts (guard) are the evidence.
import { readFileSync, appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { paths, latestRun } from "./core.mjs";
try {
  const input = JSON.parse(readFileSync(0, "utf8") || "{}");
  const P = paths(process.env, input.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd());
  const run = latestRun(P.runs);
  if (run) {
    const dir = join(run, "handoff");
    mkdirSync(dir, { recursive: true });
    const role = process.env.SIEVE_ROLE || "session";
    appendFileSync(join(dir, `${role}.md`), `\n## ${new Date().toISOString().slice(0, 16).replace("T", " ")}\n- session_id: ${input.session_id || "unknown"}\n- resume: cd ${P.project.dir} && sieve resume ${input.session_id || "<id>"} --role ${role}\n`);
  }
} catch {}
process.exit(0);

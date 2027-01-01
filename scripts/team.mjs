#!/usr/bin/env node
// `sieve team [dir]`: put the team into a project so any AI tool, or a plain terminal, can use it.
// Existing files are never replaced: rules are added to AGENTS.md, and other tools get a pointer.
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const source = join(dirname(fileURLToPath(import.meta.url)), "..", "templates", "team");
const target = resolve(process.argv[2] ?? ".");
const at = (f) => join(target, f);

const BLOCK = `<!-- sieve:team:start -->
## Team

This project is run by a small team of agents. Before you do anything else:

1. Read \`team/START.md\` for the rules and \`HANDOFF.md\` for where the work stands.
2. Run \`node team/board.mjs\` to see open jobs.
3. If you were given a job, read its owner's file in \`team/roles/\`. If you were given a new request, act as \`team/roles/master-plan.md\`.
<!-- sieve:team:end -->
`;

/** Add text to a file unless `mark` is already in it. */
function ensure(file, mark, text) {
  const now = existsSync(at(file)) ? readFileSync(at(file), "utf8") : "";
  if (now.includes(mark)) return console.log(`keep  ${file}`);
  if (now) appendFileSync(at(file), `${now.endsWith("\n") ? "" : "\n"}\n${text}`);
  else writeFileSync(at(file), text);
  console.log(`${now ? "add to" : "write"} ${file}`);
}

mkdirSync(target, { recursive: true });
for (const f of ["START.md", "models.md", "board.mjs", "roles", "hooks"]) cpSync(join(source, f), at(join("team", f)), { recursive: true, force: false });
// Sales and Media each have one file, shared with supervised runs, so an update reaches both.
for (const role of ["sales", "media"]) cpSync(join(source, "..", "..", "harness", "profiles", `${role}.md`), at(join("team", "roles", `${role}.md`)), { force: false });
console.log("write team/  (files you already had are kept)");
if (!existsSync(at("HANDOFF.md"))) cpSync(join(source, "HANDOFF.md"), at("HANDOFF.md"));
ensure("AGENTS.md", "sieve:team:start", BLOCK);
ensure("CLAUDE.md", "@AGENTS.md", "@AGENTS.md\n");
ensure("GEMINI.md", "AGENTS.md", "Read AGENTS.md in this folder and follow it.\n");

console.log(`
Ready in ${target}. Open it in any AI coding tool and ask for one thing.
In a plain terminal:   node team/board.mjs
Check every commit:    git config core.hooksPath team/hooks`);

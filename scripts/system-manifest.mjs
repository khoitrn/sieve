#!/usr/bin/env node
// Builds sieve.system.json: a machine-readable map of the multi-agent system (roles, their
// models, tools and the sieve: skills their instructions name, plus the run profiles), so a
// viewer such as sieve-dashboard can show it without parsing the harness itself.
// `node scripts/system-manifest.mjs` writes the file; `--check` exits 1 if it is out of date.
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const fm = (t) => {
  const m = t.match(/^---\n([\s\S]*?)\n---\n?/);
  return m ? Object.fromEntries(m[1].split("\n").map((l) => l.match(/^([\w-]+):\s*(.*)$/)).filter(Boolean).map((x) => [x[1], x[2].trim()])) : {};
};
const ORDER = ["interviewer", "lead", "reader", "researcher", "synthesizer", "builder", "verifier", "scanner"];

export function buildManifest() {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const skillNames = new Set(JSON.parse(readFileSync(join(root, "sieve.index.json"), "utf8")).skills.map((s) => s.name));
  const adir = join(root, "harness", "agents");
  const roles = readdirSync(adir).filter((f) => f.endsWith(".md")).map((f) => {
    const text = readFileSync(join(adir, f), "utf8");
    const meta = fm(text);
    const named = [...text.matchAll(/sieve:([a-z0-9-]+)/g)].map((m) => m[1]);
    const bare = [...skillNames].filter((n) => new RegExp("`" + n + "`").test(text));
    return {
      name: meta.name || f.replace(/\.md$/, ""),
      description: meta.description || "",
      model: meta.model || "",
      tools: (meta.tools || "").split(",").map((s) => s.trim()).filter(Boolean),
      skills: [...new Set([...named, ...bare])].filter((n) => skillNames.has(n)).sort(),
      file: `harness/agents/${f}`,
    };
  }).sort((a, b) => (ORDER.indexOf(a.name) + 99) % 99 - (ORDER.indexOf(b.name) + 99) % 99 || a.name.localeCompare(b.name));
  const pdir = join(root, "harness", "profiles");
  const profiles = readdirSync(pdir).filter((f) => f.endsWith(".md") && f !== "README.md").sort().map((f) => {
    const text = readFileSync(join(pdir, f), "utf8");
    const title = (text.match(/^#\s+(.*)$/m) || [, f])[1].replace(/^Profile:\s*/i, "");
    // First paragraph after the title, joined across its wrapped lines.
    const paras = text.split(/\n\s*\n/).map((b) => b.trim()).filter((b) => b && !b.startsWith("#") && !b.startsWith("-"));
    const summary = (paras[0] || "").replace(/\s*\n\s*/g, " ");
    return { name: f.replace(/\.md$/, ""), title, summary, file: `harness/profiles/${f}` };
  });
  return {
    name: "sieve",
    version: pkg.version,
    roles,
    profiles,
    files: { loop: "harness/LOOP.md", platform: "harness/PLATFORM.md", readme: "README.md", next: "docs/roadmap.md", security: "docs/design/runs-security.md", skills: "sieve.index.json" },
  };
}

const out = join(root, "sieve.system.json");
const text = JSON.stringify(buildManifest(), null, 2) + "\n";
if (process.argv.includes("--check")) {
  if (!existsSync(out) || readFileSync(out, "utf8") !== text) { console.error("sieve.system.json is out of date: run `node scripts/system-manifest.mjs`"); process.exit(1); }
  console.log("sieve.system.json is current.");
} else { writeFileSync(out, text); console.log(`wrote ${out}`); }

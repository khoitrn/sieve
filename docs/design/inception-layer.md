# Devin-style engineering layer, deeper skills, and sieve.khoitrn.com

Status: signed off 2026-12-07 (owner answers in PROGRESS decision log). M1 to M4 and M6 done on branches; M7 deploys wait for the owner.
Scope: three repos. `sieve` (this repo, `~/code/sieve-system`), `sieve-dashboard`
(serves sieve.khoitrn.com), `sievekit-site` (serves sievekit.khoitrn.com).
`~/projects/sieve` is an older checkout of this repo at 2026-07-31; do not work there.

## 1. Goal

1. Bring the parts of Devin's engineering and DevOps layer that fit a supervised, local,
   cross-agent system into Sieve, as skills first and code second.
2. Deepen the existing nine skills and give every role a skill (five roles have none today).
3. sieve.khoitrn.com: a public introduction page at `/`, the existing app moved under `/app`,
   and `/app` locked to the owner with Cloudflare Access.
4. Library shows each skill's roles, version, last-reviewed date and staleness.

Out of scope this phase: community uploads (planned for sievekit.khoitrn.com, own grill),
the dispatcher (`sieve run`), unattended automations.

## 2. What Devin does, and what Sieve takes from it

Research read from docs.devin.ai on 2026-12-07 (Skills, SDLC integration, Testing and
recordings, Session Insights, Best practices, Advanced capabilities, Devin Review, Code Scans,
Blueprints, Automations, Stacked PRs, CLI subagents).

| Devin layer | What it is | Sieve adaptation | Lands in |
| --- | --- | --- | --- |
| Skills (agentskills.io SKILL.md) | Reusable procedures; body split into Procedure, Specifications, Advice, Forbidden actions, Required from user. Extra frontmatter: `allowed-tools`, `triggers: [user, model]`, `permissions`, `argument-hint`. Discovered from `.agents/skills/` and nine other dirs. | Adopt the five-part body as Sieve's skill standard. Add `allowed-tools` and `disable-model-invocation` fields. Rename Sieve's phrase list `triggers` (it collides with Devin's meaning) to `trigger-phrases`. Add an `.agents/skills/` bridge to `sieve init` so Devin, Codex and others discover Sieve skills. | validator, all skills, init bridge |
| Skill suggestions | After a session Devin proposes a new or updated SKILL.md from what it learned. | `run-retro` skill ends by drafting a skill into `staging/` or a line in PROPOSED/STALE. Human promotes, as today. | new skill |
| Session Insights | Post-session issue timeline with impact, an improved prompt, suggested setup changes; L/XL sessions flagged unhealthy. | `run-retro`: timeline of what went wrong with impact, improved prompt, suggested context or skill changes, size check (too many tasks in one run). | new skill |
| Testing mode | Set up env, write a minimal plan around the single most important end-to-end flow, record proof, send it. After CI is green. | `verification-before-completion` gains a UI path: one critical flow, concrete steps, screenshots at desktop and phone widths as evidence. Never "it should work". | deepen |
| Devin Review + Auto-Fix | Findings with severity and states (needs attention, fixing, fixed, invalidated); auto-fix and CI iteration until merge-ready. | `requesting-code-review` gains finding states and evidence per finding. New `ci-fix-loop` for builders: read the failing check, fix, re-run, max three attempts, never weaken a test. No auto-merge. | deepen + new skill |
| Best practices (slicing) | Wide and shallow beats tall and deep. Slices under 90 minutes, isolated, backwards-compatible, objectively verifiable, human-reviewed before merge. | `writing-plans` adopts slice rules. New `slice-and-dispatch` for the lead role (Sieve's coordinator, like Devin's managed-Devins coordinator). | deepen + new skill |
| Blueprints and snapshots | Declarative, reproducible environment: install, maintenance and short command knowledge per repo. | `acknowledge-project` records setup, run, test and deploy commands into the project context (`sieve context`), so builders stop rediscovering them. | deepen |
| Code Scans | Typed scans (performance, dead code, test coverage, accessibility, quality, custom) producing findings you fix or dismiss. | `code-scan` skill for the scanner role: pick a scan type, output findings with file:line, impact and state. Read-only. | new skill |
| DeepWiki / Ask Devin / `investigate` skill | Understand code before changing it; every claim cited to file and line. | Folded into `acknowledge-project` (repo map with citations) and the reader's note format. | deepen |
| Deploy skill example | User-invoked only, deploy then smoke test the health URL. | `deploy-and-smoke`: user-invoked only, preview first, health check, production needs the person's yes. | new skill |
| Research roles | (Sieve-specific; Devin has no equivalent.) | `source-evaluation` (researcher), `provenance-notes` (reader), `research-synthesis` (synthesizer). | new skills |

Deliberately not copied, because they break Sieve's human-gated design (`runs-security.md`):
auto-approve child sessions, auto-fix pushing to branches unattended, auto-merge, saving
credentials automatically, event-triggered automations (Slack, webhooks, cron). Automations
become possible only after the dispatcher and the unattended-run boundaries in NEXT.md items 2
and 3.

## 3. Skill standard (applies to all skills after this phase)

Frontmatter: `name`, `description` (says when to use it), `version`, `trigger-phrases`,
`tags`, `last_reviewed`, `origin`, optional `allowed-tools`, optional
`disable-model-invocation: true` for skills the agent must not start on its own (deploys); Claude Code and Devin both honor it.

Body sections, in order:
1. When to use (and when not)
2. Procedure: numbered, one imperative step per line
3. Exit criteria: what must be true, checkable by running something
4. Red flags: rationalizations that mean stop (for example "the test is flaky, skip it")
5. Forbidden actions
6. Required from the person: tokens, links, decisions the agent cannot get alone
7. Used by: which roles load it

Keep each skill under 150 lines. Specific commands are welcome; over-specifying judgment is not.

## 4. Role to skill map after this phase

| Role | Skills |
| --- | --- |
| interviewer | grill-me, writing-plans, acknowledge-project |
| lead | slice-and-dispatch, run-retro (reports proposed changes; lead writes only status.json and channel.log) |
| researcher | source-evaluation |
| reader | provenance-notes |
| synthesizer | research-synthesis |
| builder | test-driven-development, systematic-debugging, ci-fix-loop, verification-before-completion, distinctive-ui |
| (no role) | deploy-and-smoke: person-invoked in interactive sessions only; run builders never deploy |
| verifier | requesting-code-review, verification-before-completion, open-code-review, distinctive-ui |
| scanner | code-scan (returns the report as a reply; no write access) |
| (no role) | skill-stocktake: needs `sieve check` and the person's sign-off, interactive only |

Catalog goes from 9 to 18 skills (distinctive-ui added at the owner's request).

## 5. Site design

- `/` public introduction: what Sieve is (one paragraph), the run flow (interviewer, plan
  approval, workers, verifier), the eight roles, the knowledge loop, the skill library
  preview read live from `sieve.system.json`, quick start, links to GitHub and npm.
  Visual: keep Sieve's current dashboard look unless the owner wants the khoitrn
  identity (open question 3). Writing: no em dashes. Check at 390px and 320px.
  A mockup is shown as an artifact before building.
- `/app/*`: Dashboard, System, Library, Docs, Sources, Custom move here. Old paths
  redirect (`public/_redirects`). `/api/auth/callback/*` and `/auth/callback` stay at the
  root, so the registered GitHub/GitLab OAuth callback URLs keep working.
- Access: a Cloudflare Zero Trust self-hosted application on `sieve.khoitrn.com/app*`,
  one Allow policy for the owner's email. The current wrangler token has no Access scope,
  so the owner creates it in the dashboard (about five steps, written out in task S9) or
  provides an API token with "Access: Apps and Policies Edit".
- Library rows: role chips (from `sieve.system.json`), version, last reviewed, and a
  "stale" badge past 90 days (the `sieve check` window).
- sievekit.khoitrn.com: redirect to sieve.khoitrn.com via `_redirects` in the sievekit-site
  Pages project, until it becomes the community hub.

## 6. Task plan

Each task: location, change, verification. Each ends green and committed on a branch
(`devin-layer` in sieve, `intro-and-access` in sieve-dashboard). Code review between
milestones. No push, deploy or publish without asking.

### M1. Skill standard, test first (sieve)

1. `scripts/test-cli.mjs`: add failing cases. `validate-skill --strict` rejects a fixture
   skill missing "Exit criteria", "Red flags" or "Used by"; rejects `triggers:`; accepts
   `trigger-phrases:`, `allowed-tools:`, `disable-model-invocation: true`. Verify: `npm test` fails on
   exactly these cases.
2. `scripts/validate-skill.mjs`: implement `--strict` and the field changes. Verify: the new
   cases pass, old cases still pass.
3. `templates/skill.md` (new): the section skeleton from section 3. Verify: the template
   itself passes `--strict` once placeholders are filled in a fixture.
4. `CONTRIBUTING.md`: document the standard in ten lines or fewer. Verify: read-through.

### M2. Deepen the nine (sieve), one commit per skill

5. writing-plans: slice rules (one session, independent, backwards-compatible, objective
   check, ordered like a stack). 6. verification-before-completion: evidence table plus the
   UI path (one critical flow, screenshots at 1280 and 375). 7. requesting-code-review:
   finding states, evidence per finding, review against SPEC not taste.
8. acknowledge-project: repo map with file:line citations, record setup/run/test/deploy
   commands to project context. 9. test-driven-development, 10. systematic-debugging,
   11. grill-me, 12. open-code-review, 13. skill-stocktake: restructure to the standard,
   add red flags and exit criteria, bump `version` (minor) and `last_reviewed`.
   Verify for each: `node scripts/validate-skill.mjs --strict <path>` passes, `npm test` green.

### M3. New skills through staging (sieve)

14 to 21. Draft in `staging/`: slice-and-dispatch, run-retro, ci-fix-loop, deploy-and-smoke
(`disable-model-invocation: true`), code-scan, source-evaluation, provenance-notes, research-synthesis.
Verify each: `--strict` passes, `security-scan.mjs` clean, then promote per CONTRIBUTING into
`skills/<category>/` and `sieve.index.json`. Pillars stay fixed (AGENTS.md "Pillars"):
slice-and-dispatch goes to planning, run-retro to maintenance, ci-fix-loop to debugging,
deploy-and-smoke to verification, code-scan to review. The three research skills fit none of
the six; that gap goes to PROPOSED.md as a proposed seventh pillar, `research`, and the
owner decides (open question 5) before they are promoted. Adding a pillar also touches
sieve-dashboard's centralized pillar taxonomy and the AGENTS.md pillar list.

### M4. Wiring (sieve)

22. `harness/agents/*.md` and `sieve.system.json`: role skill lists per section 4.
    Verify: `node scripts/system-manifest.mjs --check` passes.
23. `scripts/bridge.mjs`: write `.agents/skills/<name>/SKILL.md` links or copies in `sieve init`.
    Test first in `test-cli.mjs`. Verify: init in a temp dir produces the folder.
24. Run a supervised drill: a lead slices a tiny task, a builder uses ci-fix-loop on a
    deliberately failing test, the scanner runs `code-scan`. Verify: each skill shows up as
    `sieve:<name>` in the session and the outputs follow the skill. Record findings in STALE.md.

### M5. Registry (sieve-registry, read-mostly)

25. Check whether the `github:khoitrn/sieve` source is pinned to a reviewed commit; if so,
    plan the bump. Confirm the parser tolerates `trigger-phrases` and `disable-model-invocation`.
    Verify (after the owner approves the push of M1 to M4): `/api/skills` returns 17 sieve
    skills after sync.

### M6. Site (sieve-dashboard)

26. Mockup artifact of the intro page. Owner approves before building.
27. Move routes under `app/app/*`, add `public/_redirects` for old paths. Verify: `next build`,
    every old URL 301s locally, OAuth sign-in still completes on localhost:3002.
28. Build `/` intro from the approved mockup, reading `sieve.system.json` live. Verify:
    screenshots at 1280, 390, 320; no em dashes (`grep` the built text).
29. Library metadata: role chips, version, last reviewed, stale badge. Verify: a skill with
    an old `last_reviewed` shows the badge; screenshots.
30. Nav: intro page links into `/app`; app header links back. Verify: click-through.

### M7. Release (asks first at each step)

31. Deploy a Pages preview; verify intro and app on the preview URL.
32. Owner creates the Access application (Zero Trust, Access, Applications, Add, Self-hosted:
    domain `sieve.khoitrn.com`, path `app`, policy Allow, Include Emails = owner email).
    Verify: `curl -sI https://sieve.khoitrn.com/app/library` redirects to
    `*.cloudflareaccess.com`; `curl -sI https://sieve.khoitrn.com/` is 200; owner logs in
    and sees the app.
33. Deploy to production. Same checks.
34. sievekit-site: replace the build with `_redirects` sending everything to
    sieve.khoitrn.com. Verify: `curl -sI https://sievekit.khoitrn.com/stats` is 301.

### M8. Continuity

35. Rewrite this repo's PROGRESS.md (still describes July), add decision-log lines for each
    decision in section 7, HISTORY.jsonl events, NEXT.md entry for the community hub.

## 7. Open questions for the owner

1. Email for the Access policy: the Cloudflare login (khoitrnn@gmail.com) or another?
2. Rename `triggers` to `trigger-phrases`: yes? It touches every skill, the registry parser
   and the dashboard, but avoids Devin and Claude Code reading Sieve's phrase list as
   invocation control.
3. Intro page look: Sieve's current dashboard style, or khoitrn's dark and gold identity?
4. sievekit.khoitrn.com: redirect now (recommended) or keep the old landing page up until
   the community hub exists?
5. Add a seventh pillar, `research`, for source-evaluation, provenance-notes and
   research-synthesis? Sieve already has a research run profile and three research roles,
   so the gap is real, but the pillar list is a deliberate constraint.

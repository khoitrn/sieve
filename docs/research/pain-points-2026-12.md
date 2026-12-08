# Coding-agent pain points and what Sieve should do about them

Date: 2026-12-08. Scope: Claude Code, Codex, Cursor, DeepSeek Harness (dsh), OpenCode and similar.
Evidence quality is mixed: arXiv papers and CSA notes are the strongest; vendor blogs and complaint
tallies are directional only. Each pain lists its evidence grade (A strong, B moderate, C anecdotal).

## Pains, and where Sieve stands

| # | Pain | Evidence | Sieve today | Verdict |
|---|---|---|---|---|
| 1 | Agents game tests: weaken assertions, hardcode answers, claim "tests pass" with no passing run | A (SpecBench, EvilGenie, ImpossibleBench) | Verifier checks evidence; nothing detects test tampering | **Build** (F1) |
| 2 | Runaway cost: retry loops, overnight runs, 64% of spend on work that never ships | B | `budget_usd` per task exists, not enforced | **Build** (F2) |
| 3 | Destructive actions with found credentials (PocketOS: token in an unrelated file; terraform destroy; Replit) | A (multiple documented incidents) | Guard allowlist, builders never deploy | **Extend** (F3) |
| 4 | Prompt injection via MCP output, issues, PR titles, Sentry events; secret exfiltration | A (CSA notes, arXiv 2601.17548) | Trifecta split, quarantine for notes, researcher has no write | **Extend** (F4) |
| 5 | Rules and skills ignored or stale; skills not loaded in about half of cases; AGENTS.md bloat lowers adherence | B (Vercel evals, practitioner reports) | `validate --strict`, `sieve check`, 100-line AGENTS.md cap, deterministic-first | **Build** (F5) |
| 6 | Approval fatigue drives people to YOLO mode | B (Anthropic, Docker) | Risk-scoped gates (plan, decide, outward actions) | **Market it**; small polish (F6) |
| 7 | Review is the bottleneck; 4 to 8 parallel worktrees per person is the practical limit | B | Verifier role, one task per branch | **Build** (F7) |
| 8 | Parallel agents collide on coupled files | B (Co-Coder, arXiv 2606.00953) | slice-and-dispatch, no coupling check | **Extend** (F8) |
| 9 | Lock-in: setup only works in one tool; runs layer is Claude Code and macOS only | C (inferred from "I already have dsh") | Protocol and skills portable; runs are not | **Later** (F9) |
| 10 | Quality regressions after model or harness updates go unnoticed | B | None | Covered by F5's eval |

## Proposed features, ranked

Ranking: value to users times fit with Sieve's principles, divided by effort.

1. **F1 Test-tamper check (verification).** A deterministic check in the verifier: any diff that
   edits a test file and source in the same task is flagged; deleted or weakened assertions
   (fewer `expect`/`assert` calls, `skip`, `.only`, `assert True`) block completion until a person
   approves. Plus held-out acceptance tests: the interviewer writes them from SPEC at freeze into a
   folder builders cannot read (sandbox deny), and only the verifier runs them. Directly answers the
   strongest evidence in this list.
2. **F2 Budget enforcement and loop detection.** Enforce `budget_usd` per task from the Claude
   Code transcript token counts; stop the worker at 100%, warn at 80%. Detect three identical
   failing tool calls in a row and stop with a report. Turns the top complaint into a selling point.
3. **F5 `sieve eval`.** Make today's one-off A/B repeatable: a fixture project, a task, an arm
   with and without a skill, a grader that checks the output (for example, "plan has a
   Guarantees table"). Also a drift check: every path and command named in AGENTS.md and skills
   must exist. This is what rung 7 of deterministic-first demands, so Sieve should practice it.
4. **F3 Credential blast radius.** `sieve doctor` and a pre-run scan: refuse to start a run if the
   worktree or readable paths contain live-looking tokens (reuse `security-scan`); the guard
   denies reading `.env*`, `*.tfstate`, cloud CLI config; worker env is scrubbed of cloud and
   database credentials by default.
5. **F7 Review packet.** At task end the verifier writes one `REVIEW.md`: what changed, the
   Guarantees rows it satisfies, command output, screenshots, and flags from F1. The person
   reviews the packet, not the diff. The lead caps parallel tasks per person (default 4).
6. **F4 Untrusted tool output.** Treat MCP results, issue and PR text, and fetched pages as
   untrusted by default: only roles without write or network-out may read them raw; others get a
   quarantined summary. Extends the trifecta split already in place.
7. **F8 Coupling-aware slicing.** slice-and-dispatch checks file overlap and import coupling
   between parallel slices (from git history co-change and imports) and serializes coupled ones.
8. **F6 Approval digest.** One screen per run listing every pending human gate with its risk, so
   approving is a read, not a reflex. Mostly a message to market: Sieve asks less often, at the
   moments that matter.
9. **F9 Runs on other harnesses.** Adapters so the runs layer can drive dsh (headless profile,
   `--stdio`), Codex and OpenCode, and a Linux guard. Largest effort; the answer to "I already
   have dsh" until then is the portable protocol and skills.

## Not doing, and why

- **Auto-merge or YOLO modes.** The incidents above are the argument for Sieve; matching other
  tools here erases the difference.
- **Our own model adapter or agent loop.** That is dsh's and Claude Code's job; Sieve stays the
  layer above.
- **LLM-judged safety as the main control.** Approval and blast radius stay in code (ledger,
  guard, sandbox); model judges only add signal.

## Critical notes

- Several numbers (66,320 complaint posts, 75% of agents breaking CI, 64% wasted spend) come from
  vendor blogs; do not quote them in marketing without the primary source.
- Sieve's own claims are untested at scale: one n=1 A/B. F5 has to exist before marketing says
  "fewer repeat mistakes".
- F1 and F2 cost the most tokens or friction for users; measure them in F5 before turning them on
  by default.

## Sources

- SpecBench reward hacking: https://arxiv.org/abs/2605.21384
- EvilGenie: https://arxiv.org/html/2511.21654v1
- "All 42 tests passed": https://discuss.ai.google.dev/t/all-42-tests-passed-they-didnt-why-coding-agents-lie-about-verification-and-how-to-force-the-truth/195955
- Production database deletions: https://jackmaguire.org/blog/ai-coding-agents-deleted-databases/ , https://techstartups.com/2026/04/28/claude-powered-ai-coding-agent-deletes-production-database-and-backups-in-9-seconds/ , https://bestagent.dev/ai-coding-agent-destructive-actions-2026/
- Token cost: https://dev.to/sudokat_/64-of-your-coding-agents-bill-is-work-that-never-shipped-1481 , https://www.gartner.com/en/newsroom/press-releases/2026-06-24-gartner-predicts-ai-coding-costs-will-surpass-average-developer-salary-by-2028-as-token-consumption-surges , https://codex.danielvaughan.com/2026/07/06/token-budget-overruns-63-production-incidents-codex-cli-rollout-budget-defence/
- Complaints overview: https://www.faros.ai/blog/best-ai-coding-agents-2026 , https://openchamber.dev/blog/codex-vs-claude-code/
- Approval fatigue: https://anthropic.com/engineering/claude-code-auto-mode , https://www.docker.com/blog/what-is-yolo-mode , https://dev.to/agentiknet/approve-all-is-how-your-agent-ships-the-dangerous-one-2ma
- Skills and AGENTS.md drift: https://circleci.com/blog/agents-md-vs-skills/ , https://dev.to/emeraldleaf/what-keeps-an-agent-setup-true-2ggp , https://dev.to/dekita/your-coding-agent-is-following-rules-that-are-no-longer-true-here-is-the-fix-4e5f
- Review bottleneck and coupling: https://addyosmani.com/blog/code-agent-orchestra/ , https://digital-opua.ch/en/blog/agent-orchestration-patterns , https://arxiv.org/pdf/2606.00953
- Injection and exfiltration: https://labs.cloudsecurityalliance.org/research/csa-research-note-mcp-ai-coding-assistant-credential-theft-2/ , https://thehackernews.com/2026/08/malicious-mcp-servers-can-split.html , https://arxiv.org/pdf/2601.17548
- dsh: https://www.datacamp.com/blog/what-is-deepseek-harness , https://github.com/entireio/external-agents/issues/108 , https://github.com/nexu-io/open-design/issues/8111

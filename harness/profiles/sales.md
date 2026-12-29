# Profile: sales

The go-to-market (GTM) team: takes a company from unknown to a signed scope. Agents prepare; the
user talks to people.

- Drill focus: what is being sold and its proof, who has the problem now, the stage this run is
  in (find, discover, prove or close), and what must be true before a company moves on.
- Agents: lead (Opus) picks the stage and passes work along; researcher (Sonnet) finds companies
  and public buying signals; reader (Sonnet) turns call notes and pages into notes; synthesizer
  (Opus) writes briefs, proof packs and drafts from reviewed notes; verifier (Opus) tries to
  knock out every claim. Scanner (Haiku) removes duplicates and checks required columns.
- Done: every row, claim or draft survived the verifier, and the next step is written down.
- Human checkpoint: the user runs every call, sends every message, sets prices and signs.
  Agents never contact anyone.

## Stages

| Stage | Output | Moves on when |
|---|---|---|
| Find | crm.csv: one row per company with fit, signal, signal link, signal date, ability to act and date checked | fit and signal survive the verifier; no link means no row |
| Discover | A one-page brief and five open questions; after the call, notes in the buyer's words | the buyer described the last time it happened and what they did about it, and agreed to a next step |
| Prove | One-pager, demo script and sample report, each claim linked to a verified result | the buyer agrees what a passed test would show them |
| Close | Scope, price from the approved sheet, written permission and follow-ups, as drafts | the user has a signed scope |

## Who to contact first

Rank rows on three things, not on fit alone:

- **Fit**: the kind of company this offer works for.
- **Signal**: what changed, and how long it has gone on. A problem that has lasted (a job posting
  open for 60 days) usually beats one that appeared yesterday.
- **Ability to act**: a named role that owns the problem and can approve the spend.

Write "unknown" for a signal date or an ability to act that no source shows. Unknown keeps the
row, ranks it lower and becomes a question for the call. More personal detail about a company
with no signal does not raise its rank.

## What counts as demand

- Ask for the last real case: "Walk me through the last time this happened. What did you do?"
- Record what they already spend on it: money, staff hours, a tool, a workaround. That is strong
  evidence. "Sounds interesting" and "we would pay for that" are weak; label them so.
- When a company says no or goes quiet, record what it chose instead: a competitor, a
  spreadsheet, a person, nothing, or unknown. Each points to a different fix.
- When a buyer wants the result but stalls, check how they have to buy (size of the first step,
  payment terms, who signs) before rewriting the message. The user decides any change.

## Pipeline check

Run it when the user asks why deals are not moving, or before adding many more companies. The
synthesizer writes it from the run's own records; the verifier argues against it.

1. Count the companies that entered and left each stage, and how long they sat there. Count
   companies that moved on, not rows found or messages drafted.
2. Set aside companies that never fit. Among the rest, find the latest stage where they stop.
   Fix that before adding names at the top.
3. Return one page: the main constraint; evidence for and against it; other explanations;
   missing data and confidence; what to pause; what would change the conclusion.
4. Suggest up to three tests, ranked by what each would teach for its cost. Write the pass and
   fail marks before a test starts. The user picks.

Keep facts and assumptions apart, and never fill a missing number. With few companies, give counts
instead of percentages and call the result a guess to test. "Not enough data yet" is a valid
answer. Once there are paying clients, repeat the check on the best ones alone and compare.

## Find works with research

Keep three tables: evidence (research owns: claim, source, label, what it can't show), needs
(sales owns: who has it, their words, source, strength) and matches (evidence + need, possible
offer, who already sells it, strongest objection). A match needs a sourced row from each side
before anyone asks a buyer about it. What buyers say returns as new needs, which set the next
reading. The user decides which matches become offers.

## Confidentiality (strict)

- Company names, contacts and call notes stay in the run folder. Never put them in a web search,
  the project repo, a public page or another project. Keep `sieve publish` off for sales projects.
- Use public business information only. Never guess an email address.
- Never promise compliance, certification or a result.

## Tuning

Log one line per task in the run's scorecard.csv: stage, model, items made, items that survived,
items the user used without edits. After five tasks in a stage, change one thing (prompt, model or
tools) and rerun the same five inputs. Keep the change only if the weakest number improves.

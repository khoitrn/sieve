# Profile: research

For a question that needs reading, comparing and synthesizing many sources.

- Drill focus (grill-me): the exact question, what decision the answer feeds, what counts as a
  good-enough answer, which sources are trusted or excluded, and the deadline.
- Agents: lead (Opus) splits the question into sub-questions; researchers (Sonnet), one per
  sub-question, in parallel, at most three; scanner (Haiku) for skimming long documents; verifier
  (Opus) checks the claims the answer rests on against the quoted passages saved in the run.
- Outputs: findings/<task>.md per sub-question (every claim sourced, unverified ones marked);
  a final report.md with the answer first, confidence per claim, open questions, sources.
- Checking: list the claims that would change the answer if wrong, usually three to eight. Check
  each against its saved quote. Open the live page only when the quote is missing, cut off or
  disputed. Do not re-read whole sources. Mark the other claims "not checked" in the report.
- Done: every claim has a source, the ones the answer rests on are checked, and every
  sub-question is answered or marked open.
- Human checkpoint: approve the sub-question split before researchers start (it is cheap to fix
  here and expensive later).
- Notes: offer a Source Note for the final report if a notes skill is installed.

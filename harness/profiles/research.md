# Profile: research

For a question that needs reading, comparing and synthesizing many sources.

- Drill focus (grill-me): the exact question, what decision the answer feeds, what counts as a
  good-enough answer, which sources are trusted or excluded, and the deadline.
- Agents: lead (Opus) splits the question into sub-questions; researchers (Sonnet), one per
  sub-question, in parallel; scanner (Haiku) for skimming long documents; verifier (Opus)
  checks every claim against its source.
- Outputs: findings/<task>.md per sub-question (every claim sourced, unverified ones marked);
  a final report.md with the answer first, confidence per claim, open questions, sources.
- Done: the verifier finds no unsourced claim and every sub-question is answered or marked open.
- Human checkpoint: approve the sub-question split before researchers start (it is cheap to fix
  here and expensive later).
- Notes: offer a Source Note for the final report if a notes skill is installed.

# The knowledge loop

Every Sieve run, in every profile, moves through the same loop. The system decides which step is
next from what exists on disk, not from a fixed script, and says so in plain words.

```
collect  ->  note  ->  promote  ->  synthesize  ->  suggest  ->  decide  ->  (back to collect, or drill/build)
```

1. **Collect.** Sources land in the run's `inbox/`: pasted talks, transcripts, papers, articles,
   meeting notes, web pages a researcher fetched. One file per source.
2. **Note.** The `reader` agent (no shell, no web) turns each source into one standalone note
   with a provenance block, in `inbox/processed/`. Notes start as `trust: untrusted`.
3. **Promote (person).** You read each note and run `sieve promote <note> <collection>`. Only
   then does it enter the shared library (`~/.sieve/library/<collection>/`), marked reviewed, and
   the raw source moves to `inbox/done/`. This stops a hostile page from planting instructions
   that later runs would read as trusted background. Client runs use their own isolated home.
4. **Synthesize.** The `synthesizer` agent (no web) works from reviewed notes only: what they
   agree on, where they conflict, what is missing. Output: `synthesis.md`, citing notes by title.
5. **Suggest.** From the synthesis, propose what to do: ideas, experiments, research directions,
   or a build. Output: `suggestions.md`, each suggestion with its evidence and its strongest
   objection.
6. **Decide (person).** You pick and record it with `sieve decide "<choice>"`, which goes into
   the ledger (and the venture file for startup runs). Then the loop restarts: gaps become new research tasks that collect more
   sources, or a chosen suggestion becomes a new drill and plan.

## Deciding what is next

Run `sieve next`. It reads the run folder and reports the first unfinished step:

- sources waiting in `inbox/`        -> note them (reader)
- notes waiting in `inbox/processed/` -> the person reviews and promotes them
- promoted sources, no `synthesis.md` -> synthesize
- `synthesis.md` but no `suggestions.md` -> suggest
- suggestions but no decision        -> the person decides (`sieve decide`)
- decision recorded                  -> follow it: new sources, a new drill, or a build plan

Treat its answer as the default, then use judgment: if the synthesis lists gaps, propose research
tasks to fill them before suggesting anything; if the person brings a new source mid-run, it goes
to `inbox/` and the loop picks it up. Always say which step you are on and why.

# The knowledge loop

Every Sieve run, in every profile, moves through the same loop. The system decides which step is
next from what exists on disk, not from a fixed script, and says so in plain words.

```
collect  ->  note  ->  synthesize  ->  suggest  ->  decide  ->  (back to collect, or drill/build)
```

1. **Collect.** Sources land in the run's `inbox/`: pasted talks, transcripts, papers, articles,
   meeting notes, web pages a researcher fetched. One file per source.
2. **Note.** The `reader` agent turns each source into one standalone note, using the user's
   notes skill if installed (for example capacities-notes) or `templates/source-note.md`.
   The processed source moves to `inbox/done/`. Notes go to the shared library
   (`~/.sieve/library/<collection>/`) so later runs can reuse them, except client runs, whose
   notes stay inside the run folder.
3. **Synthesize.** The `synthesizer` agent works from the notes, not the raw sources: what they
   agree on, where they conflict, what is missing. Output: `synthesis.md`, citing notes by title.
4. **Suggest.** From the synthesis, propose what to do: ideas, experiments, research directions,
   or a build. Output: `suggestions.md`, each suggestion with its evidence and its strongest
   objection.
5. **Decide.** The person picks. The decision goes into `status.json` (and the venture file for
   startup runs). Then the loop restarts: gaps become new research tasks that collect more
   sources, or a chosen suggestion becomes a new drill and plan.

## Deciding what is next

Run `sieve next`. It reads the run folder and reports the first unfinished step:

- sources waiting in `inbox/`        -> note them (reader)
- notes exist but no `synthesis.md`  -> synthesize
- `synthesis.md` but no `suggestions.md` -> suggest
- suggestions but no decision        -> ask the person to decide
- decision recorded                  -> follow it: new sources, a new drill, or a build plan

Treat its answer as the default, then use judgment: if the synthesis lists gaps, propose research
tasks to fill them before suggesting anything; if the person brings a new source mid-run, it goes
to `inbox/` and the loop picks it up. Always say which step you are on and why.

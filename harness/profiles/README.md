# Run profiles

Every profile runs on the same knowledge loop (see `../LOOP.md`): collect sources, turn each
into a note, synthesize from the notes, suggest, and let the person decide. Profiles change who
works and what "done" means, not the loop.

A profile tells a run what kind of work it is: who works on it, what "done" means, and where a
person must check in. The interviewer detects profiles from the conversation; the user never has
to pick one up front. A run has one **primary** profile and may borrow tasks from others, so each
task in tasks.json carries its own `profile`.

| Profile | Use it for | Done means |
|---|---|---|
| research | Deep research on a question | A sourced report that answers the question, with confidence levels |
| ideas | Generating and stress-testing new ideas | A short list of ideas, each with its strongest objection and a cheap test |
| client | Building what a client's business needs, from scratch or on their existing system | A working app (new repo or pull requests) the client can run and maintain, matching criteria they signed |
| startup | Nurturing a startup idea over time | A decision on the next experiment, backed by evidence, logged to the venture file |
| sales | Go-to-market (GTM): taking a company from unknown to a signed scope, or finding why deals stall | Verified leads, briefs, proof or drafts, ready for the user to act on |
| media | Short videos from real work: planning, scripts, footage review, coaching and edits | A checked video the user approved, or a note that says what to film next |

Common crossings:
- startup + research: "is this market real?" becomes research tasks inside a startup run.
- startup + ideas: "what should we build first?" becomes an ideas round inside a startup run.
- ideas + research: each surviving idea gets a research task to check prior work.
- sales + research: papers and buyer needs that match become solution cards.
- media + startup: real events in a venture become videos; the user picks what may be shown.
- client is never mixed with startup or ideas: client work stays in its own run.

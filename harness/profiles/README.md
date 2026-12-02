# Run profiles

A profile tells a run what kind of work it is: who works on it, what "done" means, and where a
person must check in. The interviewer detects profiles from the conversation; the user never has
to pick one up front. A run has one **primary** profile and may borrow tasks from others, so each
task in tasks.json carries its own `profile`.

| Profile | Use it for | Done means |
|---|---|---|
| research | Deep research on a question | A sourced report that answers the question, with confidence levels |
| ideas | Generating and stress-testing new ideas | A short list of ideas, each with its strongest objection and a cheap test |
| client | Building an application for someone else | Working, tested software delivered as pull requests to the client's repo |
| startup | Nurturing a startup idea over time | A decision on the next experiment, backed by evidence, logged to the venture file |

Common crossings:
- startup + research: "is this market real?" becomes research tasks inside a startup run.
- startup + ideas: "what should we build first?" becomes an ideas round inside a startup run.
- ideas + research: each surviving idea gets a research task to check prior work.
- client is never mixed with startup or ideas: client work stays in its own run.

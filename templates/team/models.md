# Which model for which job
Names checked December 21, 2026 in the official docs. If a name is gone, keep the row and pick the closest current model.

**Pick by the job, in this order:**
1. **Risk:** if it's wrong, can it hurt safety, money, a customer or `main`? Go up a tier.
2. **Difficulty:** is the answer unclear, or do many parts have to fit together? Go up a tier.
3. **Checkable:** can a script or test prove it right? Go down a tier.
4. **Size:** many small repeats of the same thing? Use the cheapest tier, in batches.

| Job | Needs | Claude | Codex | Antigravity |
|---|---|---|---|---|
| **1. Find and sort:** search, links, lists, renames | speed, low cost | Haiku, low (D) | GPT-6 Luna, high (D) | Gemini Helium or Hydrogen, low (J) |
| **2. Clear task:** read, write, small code with a test, run a plan | steady work, clear scope | Sonnet, medium (D) | GPT-6.1 Terra, medium (J) | Gemini Helium or Hydrogen, high (D) |
| **3. Everyday building:** features, bug fixes, several files | good judgment across steps | Opus, medium (D); high for bug fixes (D) | GPT-6.2 Sol, medium (D) | Orchestrator (D) |
| **4. Plan, judge, safety:** design, checker, guards | the fewest mistakes | Opus, high (J) | GPT-6.3 Astra, medium (D) | Gemini Neon or Carbon, high (D for design, J for checking) |
| **5. Stuck:** two failed tries at tier 4 | deepest thinking, once | Fable, high (D) | GPT-6.3 Astra, high (D) | Gemini Neon, extra (D) |

D = the docs recommend this model for this kind of work. J = our judgment. Most thinking levels are our judgment too, so test them and correct the table.

**Moving up or down**
- Start at the lowest tier that passes the four questions.
- Same failure twice: go up one tier, and pass on both attempts. Raise the thinking level before the model if the work is only careless.
- Three clean results in a row at a tier: try the next one down on the same kind of job.
- The checker is never a lower tier than the builder. When you can, use a different company's model to check.
- Still failing at tier 5: stop, mark the job blocked and ask.
- Safety rules don't change with the model.

**How to switch:** Claude Code and Codex use `/model`. Antigravity uses the selector under the prompt box, or `/model` in its CLI. Some models need a paid plan; if one isn't offered, take the next one listed in the same tier, or go up a tier.

Sources: https://code.claude.com/docs/en/model-config , https://learn.chatgpt.com/docs/models , https://antigravity.google/docs/models/

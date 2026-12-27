---
name: ai-fit-check
description: >
  Decide, step by step, which parts of a workflow should use AI, which should be plain
  software, and which should stay with a person. Use when a client or teammate says "we want
  AI", when scoping an automation, or before promising an agent. Not for choosing how a
  promise gets enforced in code (deterministic-first).
version: 1.0.0
trigger-phrases:
  - "should this use AI"
  - "is this a good fit for AI"
  - "what can we automate"
  - "they want an AI agent"
tags: [planning, scoping, discovery]
last_reviewed: 2026-12-27
origin: sieve (criteria informed by OpenAI's and Anthropic's published guides on when to build agents)
---

# AI fit check

Judge each step of a workflow, not the workflow as a whole. The failure this prevents: an
agent built for work that a lookup, a rule or an existing product would do more cheaply and
the same way every time.

## When to use

After someone has walked through one real, recent case, and before a solution is named.
Not for: work nobody has described yet (grill-me), or enforcing a promised behavior
(deterministic-first).

## Procedure

1. Write the workflow as steps from that one real case. For each step note the input, the
   output, who does it, minutes taken and times per month. Mark every guess as a guess.
2. For each step, stop at the first answer that fits:
   1. **Remove**: nobody uses the output, or the step only repairs an earlier one.
   2. **Buy or configure**: a tool they own, or can buy, already does it.
   3. **Plain software**: the right answer can be looked up or written as a rule.
   4. **AI drafts, person approves**: the input is messy (scans, emails, free text) or needs
      judgment, and a person can check the result faster than doing the work. Go on to 5 only
      if every extra condition there also holds.
   5. **AI acts alone**: as above, and an automatic check catches a wrong result, a mistake is
      cheap to undo, and the owner of the process has agreed in writing.
   6. **Person**: everything else.
3. For every step marked 4 or 5, write how a wrong answer gets caught, by whom, and what it
   costs if it is missed. If nobody can say, change the step to Person.
4. Ask for about 20 past examples with known right answers, bad cases included. If they do not
   exist or may not be shared, make collecting them the first task and promise no accuracy.
5. Write the pass mark before building: the measure, the number, and who agreed to it.
6. Recommend one first step to change. "Do not build this" is a valid recommendation.

## Output

`| Step | Choice (1 to 6) | Why | How a wrong answer is caught | Examples available |`

## Exit criteria

- Every step has one choice and a reason taken from the real case.
- Every AI step names a check, a person who owns it, and the cost of a missed error.
- The pass mark is written down, or listed as an open question with who decides.
- Numbers from the client and numbers you estimated are labelled differently.

## Red flags

- "The whole process could be an agent": split it into steps and judge each one.
- "The AI will be right most of the time": say what happens the other times.
- "They asked for a chatbot": ask what happened that made them ask.
- "The demo worked": a demo on chosen examples is not the pass mark.

## Forbidden actions

- Naming an AI tool or model before step 2 is finished. Existing products may be named for
  choice 2.
- Promising an accuracy figure that was not measured on the client's own examples.
- Letting AI make the final call on money, safety, legal or compliance decisions.
- Copying client examples into a web search, a public repo or another project.

## Required from the person

- One real case, the past examples and permission to use them, and the pass mark.

## Used by

interviewer (client and process work), synthesizer (sales briefs).

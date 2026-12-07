---
name: <lowercase-hyphenated-name>
description: >
  <What it does, in one sentence.> Use when <the situation, in the words a person
  would actually type>. <When not to use it, if that is easy to confuse.>
version: 1.0.0
trigger-phrases:
  - "<a phrase a person types>"
tags: [<pillar>, <topic>]
last_reviewed: <YYYY-MM-DD>
origin: <sieve | community | a name>
# optional:
# allowed-tools: Read, Grep, Glob      tools the skill may use without a prompt
# disable-model-invocation: true        only a person may start it (deploys, anything outward-facing)
---

# <Title>

<One or two sentences: the job, and the failure it prevents.>

## When to use

<The trigger situation. Then "Not for:" with the nearest thing it could be confused with.>

## Procedure

1. <One imperative step per line, starting with a verb: run, read, write, open.>
2. <Specific commands, flags and paths are welcome. Judgment calls are not steps; put them in Advice.>

## Exit criteria

- <What must be true when done, checkable by running something or pointing at a file.>

## Red flags

- "<A thought that means you are about to cut a corner>": <what to do instead>.

## Forbidden actions

- <Things the agent must never do while this skill is active.>

## Required from the person

- <Tokens, links or decisions the agent cannot get on its own. Omit the section if none.>

## Advice

- <Preferences that apply to the whole task. Optional section.>

## Used by

<Which Sieve roles load this skill: interviewer, lead, researcher, reader, synthesizer, builder, verifier, scanner.>

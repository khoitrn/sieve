---
name: deploy-and-smoke
description: >
  Deploy to a named environment and prove the new version is live with smoke checks,
  preview first and production only with the person's explicit yes. Use only when the
  person asks to deploy or ship, for example "deploy to staging", "ship it to preview",
  or "deploy to production". Never starts on its own.
version: 1.0.0
trigger-phrases:
  - "deploy to"
  - "ship it"
  - "push to production"
tags: [verification, devops, deploy]
last_reviewed: 2026-12-07
origin: sieve (informed by Devin's deploy skill example)
disable-model-invocation: true
---

# Deploy and smoke

A deploy is outward-facing: other people see it the moment it lands. Make it repeatable,
prove it worked from the outside, and keep the way back ready.

## When to use

Only when the person asks for a deploy and names, or confirms, the target environment.

Not for: building or testing locally (verification-before-completion), or CI failures
(ci-fix-loop).

## Procedure

1. Confirm the target: environment name, URL, and the exact deploy command, read from the
   project's scripts or recorded project context. If none is recorded, ask; do not invent one.
2. Pre-flight: on the intended branch and commit (`git rev-parse --short HEAD`), working tree
   clean, full test suite passes now, build succeeds.
3. Record the current live version (a commit, release id or deployment id) so rollback has a
   target. Find the rollback command now, before you need it.
4. Deploy to preview or staging first, if the project has one. Run the smoke checks there.
5. Smoke checks, from outside the machine:
   - `curl -sI <url>` returns the expected status;
   - a string unique to the new version appears (`curl -s <url> | grep <marker>`);
   - each critical route and API endpoint named in the plan answers correctly;
   - for a UI, load the main page and check the console for errors.
6. For production: show the person the preview results and ask, in its own paragraph, for a
   yes naming the environment. Wait.
7. Deploy to production and run the same smoke checks against the production URL.
8. If any smoke check fails, roll back with the command from step 3, re-check the old version
   is live, and report.
9. Report: environment, commit, deploy id, each smoke check with its result, rollback target.

## Exit criteria

- Smoke checks pass against the real URL, with output quoted.
- The previous version and the rollback command are recorded in the report.
- Production was deployed only after the person's explicit yes.

## Red flags

- "The deploy command exited 0": that proves the upload, not the site. Run the smoke checks.
- Deploying with uncommitted changes, or from a branch other than the one agreed.
- Smoke checks against a cached CDN response: add a cache-busting query or check a header.
- Changing DNS, access policies, secrets or environment variables as part of a deploy: those
  are separate approvals.

## Forbidden actions

- Starting a deploy the person did not ask for.
- Production without an explicit yes for that environment in this conversation.
- Printing or committing secrets used by the deploy.

## Required from the person

- The target environment, the go-ahead for production, and any credentials the agent cannot
  read itself.

## Used by

No run role. Run builders never deploy (`harness/agents/builder.md`); this skill is for an
interactive session where the person is present and asks for the deploy.

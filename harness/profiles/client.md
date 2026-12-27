# Profile: client (applied AI for someone else)

For building whatever a client's business needs: a brand-new application from scratch, an AI
feature added to their existing system, or an automation of a workflow they do by hand.

## Two starting points

- **From scratch (no repo yet):** the drill starts with the business, not the software.
  Discovery comes first, then a solution design, then a new repo created for the client.
- **Existing system:** the drill reads the client's repo and stack first, then scopes the change.

## Drill focus

- The business: what they sell, who their customers are, where time or money is lost today,
  and what a win looks like in their numbers (hours saved, leads, revenue, errors avoided).
- The real problem behind the request. Clients often ask for a feature ("we want a chatbot")
  when the problem is something else ("customers can't find order status"). Find the problem.
- Who uses it day to day, their technical comfort, and what they use now.
- Constraints: budget, deadline, data sensitivity, who will maintain it after handover,
  and hosting they can afford and run.
- Acceptance criteria the client signs, written in business terms and testable.

- Which steps should use AI at all: run `sieve:ai-fit-check` on one real case before design.

## Agents

- **Discovery (from scratch only):** researchers (Sonnet) study the client's industry,
  competitors and off-the-shelf tools; a critic (Opus) asks "could they just buy this?"
  before anything is built. Output: discovery.md with the problem, options (buy, configure,
  build), and a recommendation.
- **Solution design:** the lead (Opus) proposes the simplest architecture and stack the client
  can maintain, with cost to run per month. Output: solution.md for the client to approve.
- **Build:** builders (Sonnet), one task each in its own worktree, test first; scanner (Haiku)
  for dependency and secret scans.
- **Verify:** verifier (Opus) checks against the client's signed acceptance criteria.

## Outputs

- From scratch: a new client repo with the working app, tests, a deploy guide, and a
  plain-language README.
- Existing system: pull requests to the client's repo.
- Always: CHANGES.md in plain language, a handover note (how to run, deploy, maintain, and what
  it costs per month), and a short demo script the client can follow.

## Done

Every acceptance criterion has a passing test or a demo the client can run themselves, and
someone on their side could maintain it from the handover note.

## Human checkpoints

1. Approve discovery.md with the client before any design work (from scratch only).
2. Approve solution.md, including stack and monthly cost, before building.
3. Review every pull request or release before it reaches the client.
4. Any deploy, push, or access to client data is done by a person.

## Confidentiality (strict)

- Client code, data and names never go into web searches, other projects, notes apps,
  public repos, or the user's personal context file. Discovery research is about the client's
  industry in general terms, never their private data.
- Never reuse client code in another project without written permission.
- A client run is never mixed with startup or ideas tasks.

# Profile: client (applied AI for someone else)

For building an application for another person or organization.

- Drill focus: the client's real problem (not just their requested feature), who uses it, the
  acceptance criteria the client will sign, their stack and hosting, data sensitivity, deadline,
  and budget.
- Agents: lead (Opus); builders (Sonnet), one task each in its own worktree, test first;
  scanner (Haiku) for dependency and secret scans; verifier (Opus) against the client's
  acceptance criteria.
- Outputs: pull requests to the client's repo, a CHANGES.md for the client in plain language,
  and a handover note (how to run, deploy, and maintain it).
- Done: every acceptance criterion has a passing test or a demo the client can run.
- Human checkpoints: approve the spec with the client before building; review every pull request
  before it is shared; any deploy, push, or data access is done by a person.
- Confidentiality (strict):
  - Client code, data and names never go into web searches, other projects, notes apps,
    public repos, or the user's personal context file.
  - Never reuse client code in another project without written permission.
  - A client run is never mixed with startup or ideas tasks.

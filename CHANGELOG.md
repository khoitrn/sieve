# Changelog

What changed in each version of `sievekit`. Versions follow
[semantic versioning](https://semver.org); before 1.0, a minor version may change commands.

## Unreleased

### Added
- A media team (`harness/profiles/media.md`): a producer as head coach, with writing, filming,
  editing and delivery coordinators and twelve skills in a new `media` category. `sieve team`
  installs it as a role. Used so far on one real video, not on a full supervised run.

### Changed
- Research uses fewer tokens: the researcher saves quoted passages instead of whole pages, and the
  checker checks the claims the answer rests on against those quotes.
- The note-taking role (`reader`) runs on Haiku.
- The README now opens with a line a non-technical person can paste into their AI.

## 0.2.0 (December 2026)

The first release since July. Sieve grew from a skill library into a small team for your
coding agent.

### Added
- `sieve project-guard` (macOS): let one folder's own hook scripts run, approved by you, while
  other project hooks stay off.
- `sieve team` and `sieve board`: roles and a job board as plain files, for any AI tool or
  terminal. The board will not close a job without a named checker.
- Supervised runs for Claude Code: an interview, a plan you approve, then agents with limited
  roles. The guards that enforce this are macOS only.
- Run profiles: research, ideas, client, startup and sales.
- Nine more skills, a stricter skill format, and a `research` category.
- A security check that fails when the files enforcing Sieve's rules change, and a
  [security policy](https://github.com/khoitrn/sieve/blob/main/.github/SECURITY.md).

### Changed
- New front page, and docs grouped under `docs/`.
- The nine original skills were rewritten to the stricter format.
- Tests run on Node 18 and 22 on Linux, and Node 22 on macOS.

### Good to know
- This is alpha software, and you start each agent yourself.

## 0.1.0 (July 2026)

First npm release: the skill library, the CLI and the Sieve protocol.

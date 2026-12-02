#!/usr/bin/env bash
# PreToolUse hook for Bash. Exit 2 blocks the call. Deterministic: it never asks a model.
INPUT=$(cat)
CMD=$(printf '%s' "$INPUT" | sed -n 's/.*"command" *: *"\([^"]*\)".*/\1/p')
case "$CMD" in
  *ledger.jsonl*|*approve.sh*|*"sieve approve"*)
    case "$CMD" in *"--check"*) exit 0 ;; esac
    echo "Blocked: only a person can approve plans or touch the ledger." >&2; exit 2 ;;
  *"git push"*|*"rm -rf"*|*"--dangerously-skip-permissions"*)
    echo "Blocked: '$CMD' must be run by a person." >&2; exit 2 ;;
esac
exit 0

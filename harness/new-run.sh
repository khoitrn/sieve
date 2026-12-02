#!/usr/bin/env bash
# sieve new-run: create a run folder for the current project (outside the repo).
set -euo pipefail
source "$(dirname "$0")/lib.sh"
ID="run-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$SIEVE_RUNS/$ID/handoff" "$SIEVE_RUNS/$ID/artifacts" "$SIEVE_RUNS/$ID/findings" "$SIEVE_RUNS/$ID/verify" "$SIEVE_RUNS/$ID/notes" "$SIEVE_RUNS/$ID/inbox/done"
printf '{\n  "project": "%s",\n  "run_id": "%s",\n  "stage": "collect",\n  "state": "drilling",\n  "decision": null,\n  "tasks": {}\n}\n' "$SIEVE_PROJECT" "$ID" > "$SIEVE_RUNS/$ID/status.json"
echo "$ID"
echo "run folder: $SIEVE_RUNS/$ID" >&2

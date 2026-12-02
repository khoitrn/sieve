#!/usr/bin/env bash
# sieve recall          runs for the project you are in
# sieve recall --all    runs for every project
set -euo pipefail
source "$(dirname "$0")/lib.sh"
shopt -s nullglob
if [ "${1:-}" = "--all" ]; then dirs=( "$SIEVE_HOME"/state/*/runs/*/ ); else dirs=( "$SIEVE_RUNS"/*/ ); fi
if [ ${#dirs[@]} -eq 0 ]; then echo "no runs for $SIEVE_PROJECT yet (start one with: sieve drill)"; exit 0; fi
for d in "${dirs[@]}"; do
  RUN=$(basename "$d"); PROJ=$(basename "$(dirname "$(dirname "$d")")")
  echo "=== $PROJ / $RUN ==="
  if [ -f "$d/SPEC.md" ]; then
    (SIEVE_PROJECT_DIR="/$PROJ" bash "$(dirname "$0")/approve.sh" --check "$RUN" 2>/dev/null) || true
  else
    echo "still in drill (no frozen plan yet)"
  fi
  [ -f "$d/status.json" ] && cat "$d/status.json"
  for h in "$d"/handoff/*.md; do echo "--- handoff $(basename "$h")"; tail -n 6 "$h"; done
  echo
done

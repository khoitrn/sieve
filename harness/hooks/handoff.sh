#!/usr/bin/env bash
# Stop / SessionEnd hook: record the session ID in the newest run so `sieve recall` can resume it.
source "$(dirname "$0")/../lib.sh"
SID=$(cat | sed -n 's/.*"session_id" *: *"\([^"]*\)".*/\1/p')
RUN=$(ls -1t "$SIEVE_RUNS" 2>/dev/null | head -n 1); [ -n "$RUN" ] || exit 0
F="$SIEVE_RUNS/$RUN/handoff/${SIEVE_TASK_ID:-session}.md"
printf '\n## %s\n- session_id: %s\n- resume: cd %s && sieve resume %s\n' \
  "$(date '+%Y-%m-%d %H:%M')" "${SID:-unknown}" "$SIEVE_PROJECT_DIR" "${SID:-<id>}" >> "$F"
exit 0

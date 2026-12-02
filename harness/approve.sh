#!/usr/bin/env bash
# sieve approve <run-id>          a person approves the frozen plan (needs a real terminal)
# sieve approve --check <run-id>  exit 0 only if the current plan hash is in the ledger
set -euo pipefail
source "$(dirname "$0")/lib.sh"
CHECK=0; if [ "${1:-}" = "--check" ]; then CHECK=1; shift; fi
RUN="${1:?usage: sieve approve [--check] <run-id>}"
DIR="$SIEVE_RUNS/$RUN"
for f in SPEC.md PLAN.md tasks.json; do
  [ -f "$DIR/$f" ] || { echo "missing $f in $DIR (finish the drill first)"; exit 1; }
done
HASH=$(cat "$DIR/SPEC.md" "$DIR/PLAN.md" "$DIR/tasks.json" | sieve_sha)
KEY="\"project\":\"$SIEVE_PROJECT\",\"run_id\":\"$RUN\",\"plan_sha256\":\"$HASH\""
if [ "$CHECK" = 1 ]; then
  if grep -qF "$KEY" "$SIEVE_LEDGER"; then echo "approved: $SIEVE_PROJECT/$RUN"; exit 0; fi
  echo "NOT approved: $SIEVE_PROJECT/$RUN (plan changed or never approved)"; exit 2
fi
[ -t 0 ] || { echo "approve must be run by a person in a terminal"; exit 1; }
echo "Approve $SIEVE_PROJECT/$RUN  (plan hash ${HASH:0:12}...)"
read -r -p "Type 'approve' to continue: " ans
[ "$ans" = "approve" ] || { echo "cancelled"; exit 1; }
WHO="$(git config user.name 2>/dev/null || echo "$USER")"
PREV=$(tail -n 1 "$SIEVE_LEDGER" | sieve_sha)
echo "{$KEY,\"approver\":\"$WHO\",\"ts\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\",\"prev\":\"$PREV\"}" >> "$SIEVE_LEDGER"
echo "approved and recorded"

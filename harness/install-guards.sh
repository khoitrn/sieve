#!/usr/bin/env bash
# sudo sieve install-guards
# Copies the guard to a root-owned folder and writes Claude Code managed settings, so agents
# running as you cannot edit or switch off their own guard (S3, S4).
# Managed settings apply to EVERY Claude Code session on this Mac. In plain sessions (no
# Sieve role) the guard only protects Sieve's ledger and run state; everything else passes.
set -euo pipefail
NODE="${1:?node path required}"
HARNESS="$(cd "$(dirname "$0")" && pwd)"
PREFIX="${SIEVE_GUARD_PREFIX:-/Library/Application Support/Sieve}"
MANAGED="${SIEVE_MANAGED_SETTINGS:-/Library/Application Support/ClaudeCode/managed-settings.json}"

if [ "$(id -u)" != "0" ] && [ "${SIEVE_GUARD_TEST:-}" != "1" ]; then
  echo "run with sudo: sudo sieve install-guards"; exit 1
fi
if [ -e "$MANAGED" ] && [ ! -e "$PREFIX/managed-by-sieve" ]; then
  echo "$MANAGED already exists and was not written by Sieve."
  echo "Merge it by hand (see docs/design/runs-security.md) rather than letting this overwrite it."
  exit 1
fi

mkdir -p "$PREFIX" "$(dirname "$MANAGED")"
for f in core.mjs guard.mjs handoff.mjs guard-status.mjs; do cp "$HARNESS/$f" "$PREFIX/$f"; done
( cd "$PREFIX" && for f in core.mjs guard.mjs handoff.mjs guard-status.mjs; do
    if command -v shasum >/dev/null 2>&1; then shasum -a 256 "$f"; else sha256sum "$f"; fi
  done ) > "$PREFIX/hashes.txt"
touch "$PREFIX/managed-by-sieve"

G="\\\"$NODE\\\" \\\"$PREFIX/guard.mjs\\\""
H="\\\"$NODE\\\" \\\"$PREFIX/handoff.mjs\\\""
S="\\\"$NODE\\\" \\\"$PREFIX/guard-status.mjs\\\""
cat > "$MANAGED" <<EOF
{
  "permissions": {
    "disableBypassPermissionsMode": "disable",
    "deny": [
      "Edit(~/.sieve/state/ledger.jsonl)",
      "Edit(~/.sieve/library/**)",
      "Edit(//Library/Application Support/Sieve/**)",
      "Edit(//Library/Application Support/ClaudeCode/**)"
    ]
  },
  "allowManagedHooksOnly": true,
  "hooks": {
    "SessionStart": [ { "matcher": "startup|resume|clear|fork", "hooks": [ { "type": "command", "command": "$S", "timeout": 10 } ] } ],
    "PreToolUse": [ { "matcher": "*", "hooks": [ { "type": "command", "command": "$G" } ] } ],
    "Stop":       [ { "hooks": [ { "type": "command", "command": "$H" } ] } ],
    "SessionEnd": [ { "hooks": [ { "type": "command", "command": "$H" } ] } ]
  }
}
EOF

# Folders need the search bit, including the ones project guards live in.
find "$PREFIX" -type d -exec chmod 755 {} +
find "$PREFIX" -type f -exec chmod 644 {} +
chmod 644 "$MANAGED"
if [ "$(id -u)" = "0" ]; then chown -R 0:0 "$PREFIX" "$MANAGED"; fi
# Folders the owner opted in with `sieve project-guard add` keep their guards.
SIEVE_GUARD_PREFIX="$PREFIX" SIEVE_MANAGED_SETTINGS="$MANAGED" "$NODE" "$HARNESS/project-guard.mjs" apply
echo "Guards installed in $PREFIX (root-owned) and managed settings written to $MANAGED."
echo "Note: managed hooks replace your own user hooks in every Claude Code session (allowManagedHooksOnly)."
echo "Next: sieve doctor"

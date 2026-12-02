# Shared by every runs script. Works on macOS bash 3.2.
# Run state lives in SIEVE_HOME (default ~/.sieve), never inside the project repo.
SIEVE_HOME="${SIEVE_HOME:-$HOME/.sieve}"
SIEVE_PROJECT_DIR="${SIEVE_PROJECT_DIR:-${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel 2>/dev/null || pwd)}}"
SIEVE_PROJECT="$(basename "$SIEVE_PROJECT_DIR")"
SIEVE_RUNS="$SIEVE_HOME/state/$SIEVE_PROJECT/runs"
SIEVE_LEDGER="$SIEVE_HOME/state/ledger.jsonl"
mkdir -p "$SIEVE_RUNS"; touch "$SIEVE_LEDGER"
sieve_sha() { if command -v shasum >/dev/null 2>&1; then shasum -a 256 | cut -d' ' -f1; else sha256sum | cut -d' ' -f1; fi; }

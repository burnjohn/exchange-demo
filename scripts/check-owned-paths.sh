#!/usr/bin/env bash
# Fails when the branch changed a file outside the owned paths of its plan (docs/process/workflow.md).
#
#   scripts/check-owned-paths.sh docs/plans/<plan>.md [base-ref]
#
# The base is the commit the run started from: the argument, else the plan's `base:` field (run-plan writes
# it when execution starts), else main. Comparing with main would flag everything else on the branch.
#
# Owned paths are the backticked entries on the plan's "Owned paths:" lines. `dir/**` and `*` globs work.
# A PreToolUse hook on Edit|Write does not see edits made through Bash, so this diff check is the real gate.
set -uo pipefail

PLAN="${1:-}"
[[ -f "$PLAN" ]] || { echo "usage: $0 docs/plans/<plan>.md [base-ref]" >&2; exit 2; }
BASE="${2:-$(grep -m1 -E '^base:' "$PLAN" | sed -E 's/^base:[[:space:]]*//; s/[[:space:]]*#.*$//')}"
BASE="${BASE:-main}"
git rev-parse --verify -q "$BASE^{commit}" >/dev/null || { echo "base $BASE is not a commit" >&2; exit 2; }

cd "$(cd "$(dirname "$0")/.." && pwd)" || exit 2

# Files every run may touch: the run's working files, its plan and reports, insights and snapshots that the
# spec approved (snapshots are checked by the golden tests themselves).
ALWAYS=(
  "backlog.md" "DECISIONS.md" "docs/plans/*" "docs/specs/*" "*/INSIGHTS.md" "INSIGHTS.md"
)

OWNED=()
while IFS= read -r path; do
  OWNED+=("$path")
done < <(grep -E '^\s*-\s*\*\*Owned paths:\*\*' "$PLAN" | grep -oE '`[^`]+`' | tr -d '`')

[[ ${#OWNED[@]} -gt 0 ]] || { echo "no 'Owned paths:' entries in $PLAN" >&2; exit 2; }

CHANGED="$( { git diff --name-only "$BASE"...HEAD; git diff --name-only HEAD; git ls-files --others --exclude-standard; } | sort -u)"

outside=0
while IFS= read -r file; do
  [[ -z "$file" ]] && continue
  ok=0
  for pattern in "${OWNED[@]}" "${ALWAYS[@]}"; do
    # In a case pattern `*` also matches `/`, so `dir/**` covers the whole subtree.
    # shellcheck disable=SC2254
    case "$file" in $pattern|$pattern/*) ok=1; break ;; esac
  done
  if [[ $ok -eq 0 ]]; then
    echo "outside owned paths: $file"
    outside=1
  fi
done <<< "$CHANGED"

[[ $outside -eq 0 ]] || exit 1
echo "owned paths OK ($(echo "$CHANGED" | grep -c . ) files)"

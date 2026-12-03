#!/usr/bin/env bash
# Stage 5 of docs/process/workflow.md: verify, push, open the PR, watch CI. A script, not an agent.
#
#   scripts/ship.sh --plan docs/plans/<plan>.md [--base main] [--draft]
#
# The PR body is assembled from files: the spec and plan links, the review report, the UI check report
# (when the plan has one), DECISIONS.md and the verify result.
# It never merges; merging is a person's decision.
set -uo pipefail

PLAN=""
BASE="main"
DRAFT=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --plan) PLAN="${2:-}"; shift 2 ;;
    --base) BASE="${2:-}"; shift 2 ;;
    --draft) DRAFT=(--draft); shift ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done
[[ -f "$PLAN" ]] || { echo "usage: $0 --plan docs/plans/<plan>.md [--base main] [--draft]" >&2; exit 2; }

cd "$(cd "$(dirname "$0")/.." && pwd)" || exit 2

BRANCH="$(git branch --show-current)"
[[ -n "$BRANCH" && "$BRANCH" != "$BASE" ]] || { echo "ship from a feature branch, not $BASE" >&2; exit 2; }
[[ -z "$(git status --porcelain)" ]] || { echo "commit or stash your changes first" >&2; exit 2; }

REPORT="${PLAN%.md}.review.md"
[[ -f "$REPORT" ]] || { echo "no review report at $REPORT: run the review gate first" >&2; exit 2; }
VERDICT="$(grep -E '^Verdict:' "$REPORT" | tail -n 1)"
ROUNDS="$(grep -cE '^# Review: .*round [0-9]+' "$REPORT")"
if [[ "$ROUNDS" -gt 3 ]]; then
  echo "$REPORT has $ROUNDS review rounds; the limit is 3" >&2
  exit 1
fi
case "$VERDICT" in
  "Verdict: PASS"*) ;;
  "Verdict: ROUNDS EXHAUSTED"*)
    if [[ ${#DRAFT[@]} -eq 0 ]]; then
      echo "review rounds exhausted with open Must findings: a person decides; to ship anyway use --draft" >&2
      exit 1
    fi ;;
  *) echo "$REPORT: last verdict is '${VERDICT:-none}', not PASS: Must findings are still open" >&2; exit 1 ;;
esac

scripts/verify.sh --full --plan "$PLAN" || exit 1

SPEC="$(grep -m1 -E '^spec:' "$PLAN" | sed -E 's/^spec:[[:space:]]*//')"
TITLE="$(grep -m1 -E '^# Plan:' "$PLAN" | sed -E 's/^# Plan:[[:space:]]*//')"

BODY="$(mktemp)"
trap 'rm -f "$BODY"' EXIT
{
  echo "## What and why"
  echo "- Spec: \`docs/plans/${SPEC}\`"
  echo "- Plan: \`${PLAN}\`"
  echo
  echo "## Review report"
  sed -e '1{/^---$/,/^---$/d;}' "$REPORT"
  echo
  UI_CHECK="${PLAN%.md}.ui-check.md"
  if [[ -f "$UI_CHECK" ]]; then
    echo "## UI check"
    sed -e '1{/^#/d;}' "$UI_CHECK"
    echo
  fi
  echo "## Decisions made during the run"
  sed -n '/^## Current run/,$p' DECISIONS.md | tail -n +2
  echo
  echo "## Checks"
  echo "\`scripts/verify.sh --full\` ended with VERIFY OK on $(git rev-parse --short HEAD)."
} > "$BODY"

git push -u origin "$BRANCH" || exit 1
if gh pr view "$BRANCH" >/dev/null 2>&1; then
  gh pr edit "$BRANCH" --body-file "$BODY" || exit 1
else
  gh pr create --base "$BASE" --head "$BRANCH" --title "${TITLE:-$BRANCH}" --body-file "$BODY" ${DRAFT[@]+"${DRAFT[@]}"} || exit 1
fi

# Checks are watched only when the repository has CI of its own. Without a workflow file the PR carries only
# third-party checks (a review bot), and their result says nothing about this run.
rc=0
if compgen -G ".github/workflows/*.y*ml" >/dev/null; then
  gh pr checks "$BRANCH" --watch --fail-fast
  rc=$?
else
  echo "SHIP: no CI workflow in this repository; PR checks are not watched"
fi
gh pr view "$BRANCH" --json url --jq .url
[[ $rc -eq 0 ]] && echo "SHIP OK"
exit $rc

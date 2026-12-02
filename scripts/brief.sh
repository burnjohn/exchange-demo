#!/usr/bin/env bash
# Prints an implementer's brief: the lane block from the plan and the lane's section of backlog.md.
# The main session passes this to the agent instead of the conversation (docs/process/workflow.md).
#
#   scripts/brief.sh docs/plans/<plan>.md L1
set -uo pipefail

PLAN="${1:-}"
LANE="${2:-}"
[[ -f "$PLAN" && -n "$LANE" ]] || { echo "usage: $0 docs/plans/<plan>.md <lane-id, e.g. L1>" >&2; exit 2; }
cd "$(cd "$(dirname "$0")/.." && pwd)" || exit 2

# Fenced code blocks (format examples) are skipped. A block runs from "### <lane> " (or "### <lane>" at line end) to the next "### " or "## " heading.
block() {
  awk -v lane="$LANE" '
    /^```/ { fence = !fence; if (on) print; next }
    fence && !on { next }
    $0 ~ "^### " lane "([^0-9]|$)" { on = 1; print; next }
    on && /^##+ / { exit }
    on { print }
  ' "$1"
}

SPEC="$(grep -m1 -E '^spec:' "$PLAN" | sed -E 's/^spec:[[:space:]]*//')"
LANE_BLOCK="$(block "$PLAN")"
[[ -n "$LANE_BLOCK" ]] || { echo "lane $LANE not found in $PLAN" >&2; exit 1; }

cat <<EOF
You are the implementer for lane $LANE.

- Spec: docs/plans/$SPEC (read the ACs your tasks name)
- Plan: $PLAN (your lane block is below; read other parts only for the contracts)
- Backlog: backlog.md (tick your tasks there and write your hand-off under your lane)
- Check per task: the task's narrow command, then scripts/verify.sh --scope <backend|frontend|db>

## Your lane (from the plan)

$LANE_BLOCK

## Your lane in backlog.md

$(block backlog.md || true)
EOF

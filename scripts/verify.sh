#!/usr/bin/env bash
# One check for executors, the orchestrator, pre-push and CI (docs/process/workflow.md).
#
#   scripts/verify.sh [--scope backend|frontend|db] [--full] [--plan docs/plans/<plan>.md]
#
#   --scope backend   Pint, PHPStan, Unit + Feature + Architecture tests
#   --scope frontend  Vitest tests, then production build
#   --scope db        database/tests (schema, seed) + Golden tests (they read the schema and the seed)
#   no scope          all of the above
#   --full            everything + golden snapshots + owned paths (with --plan)
#
# Runs inside the Docker stack (`make up`). The last line is `VERIFY OK …` only when every step passed and
# every test step really ran tests; agents show that line as evidence.
set -uo pipefail

SCOPE=""
FULL=0
PLAN=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --scope) SCOPE="${2:-}"; shift 2 ;;
    --full) FULL=1; shift ;;
    --plan) PLAN="${2:-}"; shift 2 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done
case "$SCOPE" in ""|backend|frontend|db) ;; *) echo "unknown scope: $SCOPE" >&2; exit 2 ;; esac

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT" || exit 2
EXEC=(docker compose exec -T)

fail() { echo "VERIFY FAILED: $*"; exit 1; }

step() {
  local name="$1"; shift
  echo "▶ $name"
  "$@"
  local rc=$?
  [[ $rc -eq 0 ]] || fail "$name (exit $rc)"
}

# PHPUnit through artisan: a zero exit is not enough, the run must report passed tests and no failures.
tests() {
  local suite="$1" out rc
  echo "▶ tests: $suite"
  out="$("${EXEC[@]}" backend php artisan test --compact --testsuite="$suite" 2>&1)"
  rc=$?
  echo "$out" | tail -n 4
  [[ $rc -eq 0 ]] || fail "tests $suite (exit $rc)"
  echo "$out" | grep -Eq 'Tests:.*[1-9][0-9]* passed' || fail "tests $suite reported no passed tests"
  echo "$out" | grep -Eq 'Tests:.*(failed|incomplete|risky)' && fail "tests $suite have failed, incomplete or risky tests"
  return 0
}

"${EXEC[@]}" backend true >/dev/null 2>&1 || fail "the Docker stack is not running; start it with make up"

want() { [[ -z "$SCOPE" || "$SCOPE" == "$1" || $FULL -eq 1 ]]; }

if want backend; then
  step "pint" "${EXEC[@]}" backend vendor/bin/pint --test
  step "phpstan" "${EXEC[@]}" backend vendor/bin/phpstan analyse --no-progress --memory-limit=1G
  step "deptrac" "${EXEC[@]}" backend vendor/bin/deptrac analyse --no-progress
  tests "Unit,Feature,Contract,Architecture"
fi

if want db; then
  tests "Database"
  tests "Golden"
fi

# Vitest: a zero exit is not enough, at least one test must have passed and none failed.
frontend_tests() {
  local out rc
  echo "▶ frontend tests"
  out="$("${EXEC[@]}" frontend npm test 2>&1)"
  rc=$?
  echo "$out" | grep -E '^ *(Test Files|Tests) ' || echo "$out" | tail -n 15
  [[ $rc -eq 0 ]] || { echo "$out" | tail -n 30; fail "frontend tests (exit $rc)"; }
  echo "$out" | grep -Eq 'Tests +.*[1-9][0-9]* passed' || fail "frontend tests reported no passed tests"
  echo "$out" | grep -Eq 'Tests +.*failed' && fail "frontend tests have failed tests"
  return 0
}

if want frontend; then
  frontend_tests
  echo "▶ frontend build"
  # The build runs in the frontend container, which mounts only frontend/ (AC5); no generated routes file may exist.
  [[ -z "$(find frontend -path frontend/node_modules -prune -o -name routes.json -print)" ]] || fail "frontend contains a routes.json"
  out="$("${EXEC[@]}" frontend npm run build --silent 2>&1)"
  rc=$?
  [[ $rc -eq 0 ]] || { echo "$out" | tail -n 30; fail "frontend build (exit $rc)"; }
  echo "$out" | grep -E '✓ built' || true
fi

if [[ $FULL -eq 1 && -n "$PLAN" ]]; then
  step "owned paths" "$ROOT/scripts/check-owned-paths.sh" "$PLAN"
fi

echo "VERIFY OK scope=${SCOPE:-all} full=$FULL"

#!/usr/bin/env bash
# One check for executors, the orchestrator, pre-push and CI (docs/process/workflow.md).
#
#   scripts/verify.sh [--scope backend|ui|db] [--full] [--plan docs/plans/<plan>.md]
#
#   --scope backend   Pint, PHPStan, Unit + Feature + Architecture tests
#   --scope ui        Vitest tests, production build, static Storybook, then in the ui-tests container: every
#                     story (render + play, axe, reduced motion, offline), screen screenshots, traceability
#   --scope db        database/tests (schema, seed) + Golden tests (they read the schema and the seed)
#   no scope          all of the above
#   every scope       first scripts/check-doc-links.sh (relative links in markdown point at existing files)
#   --full            everything + golden snapshots + the e2e suite on the seeded stack + owned paths (with --plan)
#
# Runs inside the Docker stack (`make up`); the browser checks start the test-only `ui-tests` service. The last line is `VERIFY OK …` only when every step passed and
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
case "$SCOPE" in ""|backend|ui|db) ;; *) echo "unknown scope: $SCOPE" >&2; exit 2 ;; esac

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT" || exit 2
EXEC=(docker compose exec -T)
UI=(docker compose run --rm -T ui-tests)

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
  grep -Eq 'Tests:.*[1-9][0-9]* passed' <<<"$out" || fail "tests $suite reported no passed tests"
  grep -Eq 'Tests:.*(failed|incomplete|risky)' <<<"$out" && fail "tests $suite have failed, incomplete or risky tests"
  return 0
}

# Docs first: needs no containers, so a broken relative link fails fast in every scope.
step "doc links" "$ROOT/scripts/check-doc-links.sh"

"${EXEC[@]}" backend true >/dev/null 2>&1 || fail "the Docker stack is not running; start it with make up"

want() { [[ -z "$SCOPE" || "$SCOPE" == "$1" || $FULL -eq 1 ]]; }

# On a cold start the backend container runs `composer install` first; pint and phpunit fail with exit 127 until
# vendor/ is there. Wait for it (at most 5 minutes) instead of failing.
backend_ready() {
  local waited=0
  until "${EXEC[@]}" backend test -x vendor/bin/pint -a -f vendor/autoload.php >/dev/null 2>&1; do
    [[ $waited -eq 0 ]] && echo "▶ waiting for the backend's composer install"
    (( waited >= 300 )) && fail "backend vendor/ is not ready after 300 s (see docker compose logs backend)"
    sleep 5
    waited=$((waited + 5))
  done
}

if want backend || want db; then
  backend_ready
fi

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
ui_unit_tests() {
  local out rc
  echo "▶ ui tests"
  out="$("${EXEC[@]}" ui npm test 2>&1)"
  rc=$?
  echo "$out" | grep -E '^ *(Test Files|Tests) ' || echo "$out" | tail -n 15
  [[ $rc -eq 0 ]] || { echo "$out" | tail -n 30; fail "ui tests (exit $rc)"; }
  grep -Eq 'Tests +.*[1-9][0-9]* passed' <<<"$out" || fail "ui tests reported no passed tests"
  grep -Eq 'Tests +.*failed' <<<"$out" && fail "ui tests have failed tests"
  return 0
}

# Storybook test runner (jest): every story renders, plays, passes axe, reduced motion and the offline check.
ui_stories() {
  local out rc n
  echo "▶ ui-tests stories"
  out="$("${UI[@]}" stories 2>&1)"
  rc=$?
  echo "$out" | grep -E '^Tests: ' || echo "$out" | tail -n 15
  [[ $rc -eq 0 ]] || { echo "$out" | grep -vE '^\s+at ' | tail -n 40; fail "ui-tests stories (exit $rc)"; }
  grep -Eq '^Tests: .*failed' <<<"$out" && fail "ui-tests stories have failed stories"
  n="$(echo "$out" | sed -nE 's/^Tests: +([0-9]+) passed.*/\1/p' | tail -n 1)"
  [[ "${n:-0}" -gt 0 ]] || fail "ui-tests stories ran no stories"
  echo "  stories checked: $n"
}

# Playwright screenshots: every screen story at 1440 / 1280 / 390 against the committed baselines.
ui_screens() {
  local out rc n
  echo "▶ ui-tests screens"
  out="$("${UI[@]}" screens 2>&1)"
  rc=$?
  echo "$out" | grep -E '^ +[0-9]+ (passed|failed|flaky|skipped)' || echo "$out" | tail -n 15
  [[ $rc -eq 0 ]] || { echo "$out" | grep -vE '^\s+at ' | tail -n 40; fail "ui-tests screens (exit $rc; new baselines: docker compose run --rm ui-tests screens --update)"; }
  n="$(echo "$out" | grep -cE '✓ .* @ [0-9]+ ')"
  [[ "$n" -gt 0 ]] || fail "ui-tests screens compared no screenshots"
  echo "  screenshots compared: $n"
}

# Traceability (spec AC-7) runs in ui-tests, the only container that mounts docs/specs. Strict by default: a
# redesign AC without a story fails the check (TRACE_STRICT=0 reports only); the step must print the
# "traceability: x/y" line to show it ran.
ui_trace() {
  local out rc
  echo "▶ ui-tests trace (TRACE_STRICT=${TRACE_STRICT})"
  out="$(docker compose run --rm -T -e TRACE_STRICT="$TRACE_STRICT" ui-tests trace 2>&1)"
  rc=$?
  echo "$out" | grep -E 'traceability: ' | sed -E 's/\x1b\[[0-9;]*m//g'
  [[ $rc -eq 0 ]] || { echo "$out" | tail -n 30; fail "traceability (exit $rc)"; }
  grep -q 'traceability: [0-9]*/[0-9]* redesign ACs' <<<"$out" || fail "traceability did not run"
}

TRACE_STRICT="${TRACE_STRICT:-1}"

if want ui; then
  ui_unit_tests
  echo "▶ ui build"
  # The build runs in the ui container, which mounts only ui/ (AC5); no generated routes file may exist.
  [[ -z "$(find ui -path ui/node_modules -prune -o -name routes.json -print)" ]] || fail "ui contains a routes.json"
  out="$("${EXEC[@]}" ui npm run build --silent 2>&1)"
  rc=$?
  [[ $rc -eq 0 ]] || { echo "$out" | tail -n 30; fail "ui build (exit $rc)"; }
  echo "$out" | grep -E '✓ built' || true

  echo "▶ build-storybook"
  out="$("${EXEC[@]}" ui npm run build-storybook -- --quiet 2>&1)"
  rc=$?
  [[ $rc -eq 0 ]] || { echo "$out" | tail -n 30; fail "build-storybook (exit $rc)"; }
  n="$("${EXEC[@]}" ui node -e 'const e=require("./storybook-static/index.json").entries;console.log(Object.values(e).filter(x=>x.type==="story").length)' 2>&1)"
  [[ "$n" =~ ^[0-9]+$ && "$n" -gt 0 ]] || fail "storybook-static/index.json has no stories ($n)"
  echo "  stories built: $n"

  ui_stories
  ui_screens
  ui_trace
  step "ui-tests contract (fixtures vs openapi.yaml)" docker compose run --rm -T -e CONTRACT_REQUIRED=1 ui-tests contract
fi

# Playwright end-to-end suite against the running, seeded stack (only in --full: it needs the real API and seed).
# Playwright exits non-zero when no test matches; the summary must still show at least one passed test.
ui_e2e() {
  local out rc
  echo "▶ ui-tests e2e"
  out="$("${UI[@]}" e2e 2>&1)"
  rc=$?
  echo "$out" | grep -E '^ +[0-9]+ (passed|failed|flaky|skipped)' || echo "$out" | tail -n 15
  [[ $rc -eq 0 ]] || { echo "$out" | grep -vE '^\s+at ' | tail -n 60; fail "ui-tests e2e (exit $rc)"; }
  grep -Eq '^ +[1-9][0-9]* passed' <<<"$out" || fail "ui-tests e2e ran no tests"
}

if [[ $FULL -eq 1 ]]; then
  ui_e2e
fi

if [[ $FULL -eq 1 && -n "$PLAN" ]]; then
  step "owned paths" "$ROOT/scripts/check-owned-paths.sh" "$PLAN"
fi

echo "VERIFY OK scope=${SCOPE:-all} full=$FULL"

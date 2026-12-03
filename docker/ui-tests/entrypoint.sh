#!/usr/bin/env bash
# Browser checks for the report UI (Storybook spec AC-1, AC-2, AC-4–AC-6, AC-9).
#
#   docker compose run --rm ui-tests stories            every story: render + play, axe, reduced motion, offline
#   docker compose run --rm ui-tests screens [--update] screen stories at 1440 / 1280 / 390 px vs baselines
#   docker compose run --rm ui-tests contract           vitest run tests/contract (needs backend/api/openapi.yaml)
#   docker compose run --rm ui-tests trace              vitest run tests/traceability.test.js (needs docs/specs;
#                                                       TRACE_STRICT=1 fails on a redesign AC without a story)
#   docker compose run --rm ui-tests e2e [playwright args]   end-to-end suite (ui/tests/e2e) against the running,
#                                                       seeded stack at E2E_BASE_URL (default http://web, the nginx
#                                                       service); fails when no test ran
#
# `stories` and `screens` test the static build in ui/storybook-static; build it first in the ui
# container: docker compose exec -T ui npm run build-storybook -- --quiet
# This image is glibc (Playwright's Chromium does not run on alpine), so it keeps its own node_modules volume.
set -euo pipefail

cd /var/www/ui
PORT=6006
URL="http://127.0.0.1:${PORT}"

install_deps() {
  local want have=""
  want="$(sha256sum package-lock.json | cut -d' ' -f1)-$(node -v)"
  [[ -f node_modules/.ui-tests-lock ]] && have="$(cat node_modules/.ui-tests-lock)"
  if [[ "$want" != "$have" ]]; then
    echo "ui-tests: installing dependencies (package-lock.json changed)"
    npm ci --no-audit --no-fund --loglevel=error
    echo "$want" > node_modules/.ui-tests-lock
  fi
}

serve_storybook() {
  [[ -f storybook-static/index.json ]] || {
    echo "ui-tests: ui/storybook-static is missing; run: docker compose exec -T ui npm run build-storybook -- --quiet" >&2
    exit 2
  }
  npx http-server storybook-static -p "$PORT" -a 127.0.0.1 -s -c-1 &
  npx wait-on --timeout 60000 "${URL}/index.json"
}

# ui/ is mounted read-only; Vite 5 writes a bundled copy next to the config it loads, so vitest gets a
# copy of vitest.config.mjs in the writable node_modules volume and the ui root as --root.
vitest_run() {
  mkdir -p node_modules/.ui-tests
  cp vitest.config.mjs node_modules/.ui-tests/vitest.config.mjs
  npx vitest run --config node_modules/.ui-tests/vitest.config.mjs --root /var/www/ui "$@"
}

cmd="${1:-}"
shift || true
install_deps

case "$cmd" in
  stories)
    serve_storybook
    npx test-storybook --index-json --url "$URL" --maxWorkers=1 "$@"
    ;;
  screens)
    serve_storybook
    args=()
    for a in "$@"; do
      if [[ "$a" == "--update" ]]; then args+=(--update-snapshots); else args+=("$a"); fi
    done
    STORYBOOK_URL="$URL" npx playwright test -c playwright.config.mjs "${args[@]}"
    ;;
  contract)
    vitest_run tests/contract "$@"
    ;;
  trace)
    vitest_run tests/traceability.test.js "$@"
    ;;
  e2e)
    base="${E2E_BASE_URL:-http://web}"
    npx wait-on --timeout 120000 "http-get://${base#http://}/" \
      || { echo "ui-tests: the stack is not reachable at ${base} (docker compose up -d)" >&2; exit 2; }
    E2E_BASE_URL="$base" npx playwright test -c tests/e2e/playwright.config.mjs "$@"
    ;;
  *)
    echo "usage: ui-tests stories | screens [--update] | contract | trace | e2e" >&2
    exit 2
    ;;
esac

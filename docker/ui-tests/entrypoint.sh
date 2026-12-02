#!/usr/bin/env bash
# Browser checks for the report UI (Storybook spec AC-1, AC-2, AC-4–AC-6, AC-9).
#
#   docker compose run --rm ui-tests stories            every story: render + play, axe, reduced motion, offline
#   docker compose run --rm ui-tests screens [--update] screen stories at 1440 / 1280 / 390 px vs baselines
#   docker compose run --rm ui-tests contract           vitest run tests/contract (needs backend/api/openapi.yaml)
#
# `stories` and `screens` test the static build in frontend/storybook-static; build it first in the frontend
# container: docker compose exec -T frontend npm run build-storybook -- --quiet
# This image is glibc (Playwright's Chromium does not run on alpine), so it keeps its own node_modules volume.
set -euo pipefail

cd /var/www/frontend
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
    echo "ui-tests: frontend/storybook-static is missing; run: docker compose exec -T frontend npm run build-storybook -- --quiet" >&2
    exit 2
  }
  npx http-server storybook-static -p "$PORT" -a 127.0.0.1 -s -c-1 &
  npx wait-on --timeout 60000 "${URL}/index.json"
}

cmd="${1:-}"
shift || true
install_deps

case "$cmd" in
  stories)
    serve_storybook
    npx test-storybook --index-json --url "$URL" --maxWorkers=2 "$@"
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
    npx vitest run tests/contract "$@"
    ;;
  *)
    echo "usage: ui-tests stories | screens [--update] | contract" >&2
    exit 2
    ;;
esac

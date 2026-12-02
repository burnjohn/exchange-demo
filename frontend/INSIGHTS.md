# Frontend insights

- 2026-12-03 `scripts/verify.sh` only checks that the backend container exists; on a cold `make up` it ran before
  `composer install` finished and pint failed with exit 127. L1 added a readiness wait.
- 2026-12-03 `make up` after R1 failed on port 5173: the pre-R1 containers `app` and `node` of the same compose
  project still held it. `docker compose up -d --remove-orphans` clears them (volumes stay).
- 2026-12-03 The frontend container can lose its network (npm `EAI_AGAIN`); `docker compose up -d --force-recreate
  frontend` fixes it.
- 2026-12-03 Browser checks cannot run in `node:20-alpine` (Playwright needs glibc); they run in the `ui-tests`
  service, whose Playwright version must equal the `playwright-core` pin in package.json.
- 2026-12-03 Vue 2's template compiler silently drops a `<style>` tag inside a template: a story that put its CSS
  there rendered with no styles, so a reduced-motion check "passed". Put story CSS in the SFC `<style>` block.
- 2026-12-03 Resource Timing lists only finished requests; the offline check must also listen to requests as they
  start, or a fetch still pending at story end is missed.
- 2026-12-03 `echo "$out" | grep -q …` under `set -o pipefail` fails at random on long output: grep -q exits on the
  first match, echo gets SIGPIPE (141) and the pipeline is red. Use `grep -q … <<<"$out"`.

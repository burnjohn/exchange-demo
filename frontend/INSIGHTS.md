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
- 2026-12-03 `<script setup>` hoists `defineProps()` out of `setup()`: a prop validator that references a local
  constant compiles in nothing but the Storybook (Vite) build fails. Keep such constants in a plain `<script>`
  block; `src/components/kit.test.js` imports every kit `.vue` so Vitest catches it first.
- 2026-12-03 Vue 2 condenses template whitespace: `wrapper.text()` over sibling `<p>`s has no spaces, and a closing
  tag on its own line leaves a trailing space inside an inline element ("0.3 pp )"). Keep inline closing tags tight.
- 2026-12-03 axe treats `label-content-name-mismatch` (aria-label without the visible text) and opacity-dimmed text
  (contrast) as serious: grey stale data with `filter: grayscale()` and a frame, not opacity; `<output>` is a
  `status` landmark, so it collides with a component's own `role="status"` in story queries.
- 2026-12-03 Chromium's UA stylesheet gives `<button>` `align-items: flex-start`: a chart month built as a flex
  column `<button>` collapsed its bar spans to 0 width while jsdom tests passed. Set `align-items: stretch` and
  assert a bar's rendered width in the story play function.
- 2026-12-03 A `visibility: hidden` absolutely positioned tooltip still counts toward its scroll container's width:
  the last header's InfoTip made the company table overflow at 1280 px. Closed bubbles are `display: none`.
- 2026-12-03 @vue/test-utils 1 `trigger('focus')` did not reach a listener on `<component :is="'button'">`; mount
  with `attachTo: document.body` and call `element.focus()`.
- 2026-12-03 Storybook 7.6 still sends `storyRendered` after a play function threw (`playFunctionThrewException`
  comes first). A Playwright check that waits for "render done" must collect the error events on their own, or a
  broken play passes; `tests/ui/screens.spec.js` (`layout` stories) does this, proven with a deliberately thrown play.
- 2026-12-03 `both` is a UI-only persona: every store that runs a cabinet report for it must pass `{ as: side }`,
  or `apiActor` refuses it (403 → forbidden state on the company's own page). Cabinet stories that pin a one-sided
  persona never exercise this; a store test with a `both` actor per cabinet does.
- 2026-12-03 A host-side `docker compose exec -T frontend npm run build-storybook` once hung for 10+ minutes with no
  build process inside the container. Kill the host `docker compose exec`, rebuild, and check `storybook-static`
  holds what you expect: `ui-tests` silently tests whatever build is on disk.

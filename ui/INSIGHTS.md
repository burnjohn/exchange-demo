# INSIGHTS.md

Raw, non-obvious lessons about this module, written by agents while working. This is not working context: agents
write here but don't read it before tasks. At each retro a person turns confirmed lessons into improvements
(`AGENTS.md`, docs, skills, checks, code fixes) and removes them from this file.

**Rules:**
- **One entry per lesson.** Each entry is `### YYYY-MM-DD — title`. Name the exact `file:line`, function or
  observed behavior.
- **Extend, don't duplicate.** If the lesson is already here, extend that entry. To correct an entry, add a new
  dated one that supersedes it.
- **Record only what changes a future session's behavior.** Leave out general best practice and anything obvious
  from the code.
- **Curated at each retro.** Confirmed rules move into this module's `AGENTS.md` or `docs/`, and stale entries are
  removed. A person makes that move. Keep the file under 300 lines.

## Codebase patterns

### 2026-12-03 — The UI cannot tell how many of the top 5 buyers have no company
`top5BuyerShare` ranks company-less accounts (each its own by-company row, key `d<account>`), while `top5Buyers`
drops them because the contract needs an integer `companyId`. "share < 100" is only a proxy for "some of the top
5 are unnamed": it is wrong with ≤ 5 buyers (share is 100 by contract) and with no spend. An exact sentence needs
a count in the contract (e.g. `top5BuyersWithoutCompany`). Review rounds 1–2 of traffic-charts-v2.

### 2026-12-03 — `useReferenceStore.load` dropped all but the last of lists loaded together
`ui/src/stores/reference.js` did `this.data = { ...this.data, [name]: unwrap(await getReference(name)) }`: the
spread read `this.data` before the await, so parallel loads overwrote each other. Any screen loading two lists at
once kept only the last. Fixed in traffic-charts-v2 L3 by awaiting first, then merging.

### 2026-12-03 — Pass the pinia explicitly outside a pinia-installed root
`getActivePinia()` calls `inject()` inside a component; in Vue 2 it warns "injection Symbol(pinia) not found" when
the root has no pinia (Storybook). Use `useStore(pinia)` with the app's pinia.

### 2026-12-03 — Reference lists do not go through the report transport
`ui/src/api/httpTransport.js` POSTs every `run(name)` to `/reports/<name>`. Reference lists are `GET
/reference/{name}` through `getReference` (`src/api/client.js`) and `useReferenceStore`. The mock transport answers
`run('reference/…')` (`mockTransport.js:172`), so a store that loads a list with `client.run` passes every story and
shows only codes in the real app. Found in L3 of traffic-charts-v2.

### 2026-12-03 — `ui-tests stories <path>` finds no tests
test-storybook matches `*.test.js`, so a path argument selects nothing; run the whole suite.

### 2026-12-03 — Every fixture test loop assumed the `by-company` response shape
`ui/tests/fixtures/access.test.js:11`, `invariants.test.js:104`, `cases.test.js:33`,
`tests/contract/fixtures.contract.test.js` and `src/mocks/mockTransport.test.js:17` loop over all `FIXTURES` and read
`by-company` keys. A report with its own response shape (`traffic`, like `company-changes`) must be filtered or
handled in each of them, or they fail on the new fixtures. Found by the L0 implementer (traffic-charts-v2).

### 2026-12-02 — `lineChartData` sorts `tableItems` in place
`lineChartData` in `views/finance/financialReport/FinancialReportAll.vue:643-644` and
`FinancialReportAllProfitBy.vue:453` calls `.sort()` on the computed `tableItems` array, which mutates it. Any
other computed that reads `tableItems` sees an order that depends on which computed ran first. New code that
reads `tableItems` must not depend on its order (the pie helper `lib/finance/shareChart.js` sorts its own
copy). Found independently by the implementer and the reviewer in the B1 run (commit 98a94cb).

## What doesn't work

### 2026-12-04 — The heatmap readout keeps the last cell, even after the measure changes
`HourHeatmap.vue:71,85` stores the hovered cell's label string in `readout` and never clears it: not on mouse leave
and not when `rows` change. On `/finance/financialreport/traffic`, hover Fri 22:00 and switch Measure to Impressions:
the title says "Impressions by hour and weekday" while the readout still says "$230 net profit per day". Stories and
the UI check never hover before switching. Keep the active cell (day, hour) and derive the label from the current rows.

### 2026-12-03 — `ui-tests stories` times out under host load
`docker/ui-tests/entrypoint.sh:54` runs the story runner with `--maxWorkers=2` and a 15 s play timeout. With host
load around 40 (several compose stacks from other worktrees), 3–5 different stories time out per run, so
`verify.sh --scope ui` goes red without a code cause. `docker compose run --rm ui-tests stories --maxWorkers=1` was
133/133 green on the same code. Check `uptime` before treating a story timeout as a regression.

### 2026-12-03 — Green Storybook said nothing about the routed screens' look
Storybook loads `src/design/*.css` through `.storybook/preview.js` (glob) and the font through
`preview-head.html`; the SPA's `main.js` loaded neither until S6, and loaded Bootstrap + the old Sass instead.
So every redesigned screen passed stories and screenshots while the real app at `/finance/financialreport/by-company`
had no CSS variables at all. Anything a screen needs globally must be imported in `src/main.js`, not only in the
Storybook preview.

## Tool and library notes

### 2026-12-03 — `toHaveDisplayValue` breaks once a native select becomes `SelectField`
`ExchangeReport.stories.js:271,282` assert `combobox 'Group by'` with `toHaveDisplayValue('Month'|'Week')`. That matcher
works only on `input`, `textarea` and `select`. After S6 replaced native selects with the kit `SelectField` (a
`role="combobox"` button), the week-guard play test throws, and `verify.sh --full` on 40c4b0b stops at
`ui-tests stories`. Assert a kit combobox by its text (`toHaveTextContent`) or by `aria-*`, never by display value.
In the same run `MultiSelect` "Countries with a group · AC-40" has 1 axe violation.

## Open questions

### 2026-12-02 — The "Other" pie slice never appears on the demo seed
The share pie charts show the top 20 rows plus "Other" (`lib/finance/shareChart.js`, limit 20). The demo seed
has 14 SSP and 12 DSP companies (`database/seeders/ReferenceDataSeeder.php`), and the Profit By groupings
have 4–7 rows, so every chart on the demo data has 20 rows or fewer and "Other" is never drawn, before or
after the B1 fix. Only the unit tests with 25 rows exercise it. To show the fix in a workshop, either the
seed needs more than 20 companies on one side or the demo needs a lower limit. Owner: Ivan.

## Report UI kit and Storybook (2026-12-03 run)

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
- 2026-12-03 Renaming a compose service (here `frontend` → `ui`) leaves the old container running as an orphan that keeps
  its ports (5173, 6006), even through `docker compose down`; the new service then fails with "port is already
  allocated". `make up` / `make down` pass `--remove-orphans` for this (`Makefile`).

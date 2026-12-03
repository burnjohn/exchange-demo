# AGENTS.md — ui (Vue 2.7 SPA)

Vue 2.7 SPA: Vue Router 3, Pinia, Vite 5. Every screen is built from the report kit (redesign); no Bootstrap, no chart library. It talks to the backend only
through `/api/v1` ([contract](../backend/api/openapi.yaml), [explained](../docs/architecture/api-contract.md)).
Architecture (principles, the `src/` layout now vs target): [docs/architecture/overview.md](docs/architecture/overview.md).

**Every document about this part** (its own `docs/`, the design, the redesign specs and plans, the product docs)
is listed in [README.md → Documents about this module](README.md#documents-about-this-module).

Skills: `vue2-best-practices`, `frontend-architecture`, and `security` when you touch what a persona sees.

## Where things are

| Path | What |
|---|---|
| `src/main.js`, `App.vue`, `app/DataLayer.vue` | Loads the tokens, base styles and bundled Archivo; app shell = demo persona strip + the route's screen inside the data layer (actor, clock, transport) |
| `src/api/` | The only place that imports axios or knows the base path: `http.js`, `actor.js` (persona headers), `client.js` (`/me`, reference lists), `httpTransport.js` + `reportClient.js` (every report request) |
| `src/access/` | `store.js` (who is acting, capabilities from `/me`), `PersonaSwitcher.vue` (demo strip), `actor.js` (actor and clock injection) |
| `src/reports/` | Screens: `exchange/`, `cabinet/`, `ReportScreen.vue` (Financial overview, Profit by, ARPC); one config per config-driven report (`financialOverview.js`, `profitBy.js`, `arpc.js`) + `index.js`; pure helpers (`pivot.js`, `urlState.js`, `format.js`, `shareChart.js`) |
| `src/components/<Kit>/` | The report kit, one folder per component, each with its stories (DataTable, MultiSelect, RangeField, TrendChart, ShareChart, CompanyTable, PeriodGrid, …) |
| `src/stores/` | One composable per screen (`use*.js`; `useConfigReport.js` for the three config reports), `reference.js` (filter lists), view models |
| `src/design/` | Tokens (`tokens.css` = `tokens.js`), `base.css`, `fonts/` |
| `tests/` | Vitest: import boundary, URL state, report configs, request snapshots, report screen, no legacy components, access |

## Rules

- **No business rules in the frontend.** Formulas, permissions and default filters belong to the backend. The one
  exception is `profit > 0`, a known open product question: it lives in the report configs (`profitFilter`) and is
  sent for the exchange only; components never mention profit.
- **A config report is a config.** New one = a file in `reports/` + a line in `reports/index.js`; `ReportScreen.vue`
  renders every config, do not fork it. Changing a config's request changes `tests/__snapshots__/reportRequests*`:
  that is a numbers change and needs a spec.
- **Capabilities only hide UI.** The server enforces access; a buyer or seller that sends an exchange-only metric or
  filter gets 422, so configs build the request from the persona.
- **Report parameters live in the URL** (`reports/urlState.js`, `reports/exchange/urlState.js`); a report opens with
  data: on the URL's parameters, else on its defaults (the last three full months).
- **Kit controls only.** Selects are `SelectField` (styled listbox, keyboard, option groups), never a native
  `<select>`; multi-choice is `MultiSelect`, ranges `RangeField`, on/off `ToggleSwitch`.
- **Every control says what it does.** A filter, toggle or switch gets an info tooltip (`tip` prop or `InfoTip`); an
  action button a `title`. Copy states what changes, in the persona's words.
- **Global CSS lives in `src/main.js`** (tokens, base styles, font): Storybook loads its own copy, so a green
  story does not prove the app has it.
- **New code: Composition API** (`<script setup>`). No filters, no event bus, no `$listeners`.
- **HTTP only through `src/api/`.** `tests/importBoundary.test.js` fails on axios, `fetch` or an `/api` string elsewhere.

## Checks

| Command | What it does |
|---|---|
| `docker compose exec -T ui npm test` | All frontend tests |
| `docker compose exec -T ui npx vitest run tests/urlState.test.js` | One file |
| `docker compose exec -T ui npm run build` | Production build |
| `scripts/verify.sh --scope ui` | Tests, then the build |

For UI changes also check at http://localhost:8080 (Vite dev server behind nginx): the `ui-check` skill walks the
app there through the Playwright MCP. There is no end-to-end suite; do not add one.

## Report UI kit and Storybook (redesign)

The redesigned screens were built in Storybook on contract mocks first
([spec](../docs/specs/2026-12-02-report-ui-storybook.md), [plan](../docs/plans/2026-12-02-report-ui-storybook.md));
phase B routes them on `/api/v1`, and S6 moved Financial overview, Profit by and ARPC onto the same kit.

| Path | What |
|---|---|
| `src/design/tokens.css`, `tokens.js`, `base.css`, `fonts/` | Design tokens of the redesign, bundled Archivo |
| `src/components/<Kit>/` | The report kit (CompanyTable, PeriodGrid, MirroredBarChart, CompanyPanel, ReportState, ...) + stories |
| `src/reports/exchange/`, `src/reports/cabinet/` | The five screens + stories |
| `src/stores/use*.js`, `viewModels.js` | One composable per screen: request → report client → view model + state |
| `src/api/contract.js`, `reportClient.js`, `httpTransport.js` | Report names, persona rules, the transport the screens use ([README](src/api/README.md)) |
| `src/access/actor.js` | Actor and clock injection for the screens |
| `src/mocks/` | Contract fixtures + mock transport; only Storybook decorators and tests import them |
| `.storybook/` | `main.js`, `preview.js` + decorators, `test-runner.js` |
| `tests/boundaries.test.js`, `traceability.test.js`, `contract/`, `fixtures/`, `ui/` | Kit checks, browser checks, baselines |

### Rules for the kit, screens and stories

- **Tokens only.** Colours, spacing, radii and type come from `src/design/` tokens; no raw hex (or other raw
  colour) in components. The token values are the redesign spec's AC-1.
- **No mock imports.** Nothing under `src/components/**` or `src/reports/**`, stories included, imports
  `src/mocks/**`, a transport or the report client from `src/api/**` (only the type-only `contract.js`), or a
  `*.json` file. Components never import `src/stores/**`: they get view-model pieces as props; only screens use
  a store. `tests/boundaries.test.js` enforces this.
- **Persona from the actor.** Screens have no persona or company props; they take both from the actor that the
  app shell (or the Storybook `withDataLayer` decorator) provides to the data layer. Story args never set the
  persona of a screen.
- **The frontend shows what the API returns.** No formulas, no permission rules, no client-built filters by raw
  field name.
- **Story naming.** A story that demonstrates a redesign acceptance criterion ends its name with ` · AC-n`
  (several: ` · AC-8, AC-12`); `tests/traceability.test.js` matches ids on a word boundary (`AC-1` ≠ `AC-10`).
  Screen stories carry `tags: ['screen']` (the screenshot test picks them up) and `layout: 'fullscreen'`.
  Interaction screen stories (a play that clicks or focuses) carry `tags: ['layout']` instead: page-scroll check at
  1440/1280/390 after the play, no screenshot. Every story under `src/reports` has one of the two tags.
- **Stories must pass the runner.** Every story renders and its play function passes, has no serious or
  critical axe violation, requests nothing outside Storybook, and runs no animation or transition under
  `prefers-reduced-motion: reduce`.
- **New components: `<script setup>`**, Composition API, Vue 3-friendly code (no filters, event bus or
  `$listeners`).

### Storybook checks

Tests are Vitest (`*.test.js` next to the code, or under `tests/`). Browser checks run in the test-only
`ui-tests` service (Playwright's Chromium needs glibc; the `ui` container is alpine) against the static
build in `storybook-static/`, so build it first.

| Command | What it does |
|---|---|
| `docker compose exec -T ui npm test` | All Vitest tests |
| `docker compose exec -T ui npx vitest run tests` | One folder or file |
| `make storybook` | Storybook dev server at http://localhost:6006 |
| `make storybook-build` | Static Storybook in `storybook-static/` |
| `docker compose run --rm ui-tests stories` | Every story: render + play, axe, offline, reduced motion |
| `docker compose run --rm ui-tests screens [--update]` | Screen stories at 1440 / 1280 / 390 px vs baselines; `--update` rewrites them |
| `docker compose run --rm ui-tests contract` | Contract test of the fixtures against `backend/api/openapi.yaml` |
| `docker compose run --rm ui-tests trace` | Traceability (`-e TRACE_STRICT=1` fails on a missing AC) |
| `scripts/verify.sh --scope ui` | All of the above in order; ends `VERIFY OK` |

### Gotchas

- Storybook stays on **7.6** (8 dropped Vue 2); every `@storybook/*` package is pinned to the same version.
  `playwright-core` is pinned through `overrides` to the version of the `ui-tests` image
  (`mcr.microsoft.com/playwright:v1.49.1-jammy`); upgrade the image, `@playwright/test` and the override together.
- Screenshot baselines are made and compared only inside `ui-tests`. A baseline made on macOS never matches.
- `ui-tests` mounts `ui/` read-only (only `tests/ui/` is writable) and keeps its own `node_modules`
  volume; it reinstalls when `package-lock.json` changes.
- Vue 2 templates drop `<style>` tags: a story that needs CSS imports a `.css` file or a component with `<style>`.
- Do not add mounts to the `ui` service: `backend/tests/Architecture/LayoutTest.php` fails on anything
  besides `./ui` there.

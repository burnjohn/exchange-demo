# AGENTS.md — frontend

Vue 2.7 SPA on Vite 5, built and tested on its own (it mounts only `frontend/`). Two worlds live here:

- `legacy/`: today's app (Bootstrap 3, Pinia stores for reference data, the big report views). Its rules are in
  [legacy/js/AGENTS.md](legacy/js/AGENTS.md); its command examples predate R1 (`node` service, `resources/js`):
  the service is `frontend` and the root is `frontend/`.
- `src/`: the target structure for the report UI ([target-architecture.md](../docs/architecture/target-architecture.md#frontend)),
  built in Storybook on contract mocks first ([spec](../docs/specs/2026-12-02-report-ui-storybook.md),
  [plan](../docs/plans/2026-12-02-report-ui-storybook.md)).

Skills: `vue2-best-practices`, `frontend-architecture`; `security` when you touch what a persona sees.

## Where things are (`src/`)

| Path | What |
|---|---|
| `design/` | Tokens (`tokens.css`, `tokens.js`), base styles, bundled Archivo in `design/fonts/` |
| `components/` | The report kit: presentational components + `*.stories.js` next to them |
| `reports/` | One folder per screen: `Screen.vue` + `Screen.stories.js` |
| `stores/` | One composable per screen: request → report client → view model (`viewModels.js`) + state |
| `api/` | `contract.js` (names, persona rules, types), report client, HTTP transport; see [api/README.md](src/api/README.md) |
| `access/` | The current actor (persona + company) |
| `mocks/` | Contract fixtures + mock transport; used only by Storybook decorators and tests |
| `.storybook/` | `main.js`, `preview.js` + decorators (actor, clock, transport), `test-runner.js` |
| `tests/` | `boundaries.test.js`, `traceability.test.js`, `contract/`, `ui/` (browser checks, screenshot baselines) |

## Rules for `src/`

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

## Checks

Tests are Vitest (`*.test.js` next to the code, or under `tests/`). Browser checks run in the test-only
`ui-tests` service (Playwright's Chromium needs glibc; the `frontend` container is alpine) against the static
build in `storybook-static/`, so build it first.

| Command | What it does |
|---|---|
| `docker compose exec -T frontend npm test` | All Vitest tests |
| `docker compose exec -T frontend npx vitest run tests` | One folder or file |
| `make storybook` | Storybook dev server at http://localhost:6006 |
| `make storybook-build` | Static Storybook in `storybook-static/` |
| `docker compose run --rm ui-tests stories` | Every story: render + play, axe, offline, reduced motion |
| `docker compose run --rm ui-tests screens [--update]` | Screen stories at 1440 / 1280 / 390 px vs baselines; `--update` rewrites them |
| `docker compose run --rm ui-tests contract` | Contract test of the fixtures against `backend/api/openapi.yaml` |
| `docker compose run --rm ui-tests trace` | Traceability (`-e TRACE_STRICT=1` fails on a missing AC) |
| `scripts/verify.sh --scope frontend` | All of the above in order; ends `VERIFY OK` |

## Gotchas

- Storybook stays on **7.6** (8 dropped Vue 2); every `@storybook/*` package is pinned to the same version.
  `playwright-core` is pinned through `overrides` to the version of the `ui-tests` image
  (`mcr.microsoft.com/playwright:v1.49.1-jammy`); upgrade the image, `@playwright/test` and the override together.
- Screenshot baselines are made and compared only inside `ui-tests`. A baseline made on macOS never matches.
- `ui-tests` mounts `frontend/` read-only (only `tests/ui/` is writable) and keeps its own `node_modules`
  volume; it reinstalls when `package-lock.json` changes.
- Vue 2 templates drop `<style>` tags: a story that needs CSS imports a `.css` file or a component with `<style>`.
- Do not add mounts to the `frontend` service: `backend/tests/Architecture/LayoutTest.php` fails on anything
  besides `./frontend` there.

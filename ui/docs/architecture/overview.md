---
status: current
date: 2026-12-03
spec: ../../../docs/specs/abstract-project-spec.md
---

# UI architecture

The `ui/` part is the Vue 2.7 SPA: rendering, navigation, filters, the persona switcher, charts and the design
system. It knows the backend only through the API contract ([`openapi.yaml`](../../../backend/api/openapi.yaml),
explained in [api-contract.md](../../../docs/architecture/api-contract.md)) and nothing about tables, SQL, formulas
or permission logic. How the UI sits next to the backend and the database:
[target architecture](../../../docs/architecture/target-architecture.md). Rules for agents and the checks:
[`../../AGENTS.md`](../../AGENTS.md).

Stack: Vue 2.7, Vue Router 3, Pinia, Bootstrap 3 + bootstrap-vue, vue-google-charts, Vite 5; Storybook 7.6 and
Vitest for tests, Playwright in the `ui-tests` container for browser checks.

## Principles

- **The UI shows what the API returns.** It holds no formulas and no permission rules. It hides elements based on
  capabilities from `GET /api/v1/me`, for convenience only; the server enforces access. The one known exception is
  the `profit > 0` filter the exchange report configs send (an open product question, see
  [`../../AGENTS.md`](../../AGENTS.md) → Rules).
- **A report page is configuration** on top of shared components, so adding a report means adding a config file.
- **Report parameters live in the URL,** so a link reproduces a report.
- **The persona switcher is a shell component.** Turning it into a sign-in page changes the shell only.
- **HTTP only through `src/api/`.** Nothing else imports axios, calls `fetch` or knows the `/api` path.

## Two generations side by side

The code holds two UIs today, both talking to `/api/v1`:

| | The routed SPA (report pages) | The redesign (report kit and screens) |
|---|---|---|
| What | Report pages from configs, rendered by one `ReportPage`; the routes in `src/router.js` | Five redesigned screens (the exchange report by company and by period, the buyer, seller and both-sides cabinets) on a new component kit and design tokens |
| Where | `src/reports/*.js`, `src/components/*.vue` (root), `src/stores/report.js`, `src/api/client.js` | `src/reports/exchange/`, `src/reports/cabinet/`, `src/components/<Kit>/`, `src/stores/use*.js`, `src/api/reportClient.js` |
| State | In the app at http://localhost:8080 | In Storybook on contract mocks; **not routed yet** — phase B of the redesign replaces the old pages with them ([handoff](../../../docs/handoff/2026-12-03-redesign-phase-b.md)) |

## Layout

`ui/src` as it is in the code. A **target** mark means the target architecture names it but the code does not have
it in that form yet.

| Folder | What is there now | Target, not in the code yet |
|---|---|---|
| `src/` (root) | `main.js` (bootstrap, plugins), `App.vue` (shell), `router.js` (one route per report config), `ext.js` | **target:** an `app/` folder for bootstrap, router and shell |
| `src/access/` | `store.js` (the acting persona and capabilities from `/me`), `PersonaSwitcher.vue`, `actor.js` (actor and clock for the redesigned screens) | — |
| `src/api/` | `http.js` (the only axios instance and base path), `client.js` (calls of the SPA), `actor.js` (persona headers), `types.js` (shapes of `openapi.yaml` as JSDoc), `contract.js` (report names and persona rules for the screens), `reportClient.js` + `httpTransport.js` (the screens' data layer); [README](../../src/api/README.md) | **target:** a client generated from `openapi.yaml`; today it is hand-written, and only the mock fixtures are checked against the YAML |
| `src/reports/` | One config per report page (`financialOverview.js`, `profitBy.js`, `arpc.js`, `byCompany.js`), the registry `index.js`, pure helpers (`pivot.js`, `urlState.js`, `format.js`, `shareChart.js`, …); the redesigned screens in `exchange/` and `cabinet/` | — |
| `src/components/` | Root: the SPA's shared report components (`ReportPage`, `FilterPanel`, `ReportTable`, `TrendChart`, `ShareChart`, `ReportStates`, `ExportButton`) and older widgets (`Multiselect`, `ChartPanel`, `DatePicker/`, …). One folder per kit component (`CompanyTable/`, `PeriodGrid/`, `MirroredBarChart/`, `CompanyPanel/`, `ReportState/`, …) with its stories. Helper folders without stories: `charts/` (chart scale helpers, story data), `format/` (number and date formatting); `_Smoke/` is a Storybook smoke story | — |
| `src/stores/` | Pinia `report.js` (open report, params, rows) and `reference.js` (filter lists) for the SPA; one composable per redesigned screen (`useExchangeTotals.js`, `useBuyerCabinet.js`, …) with `viewModels.js`, `mapping.js`, `requests.js` | — |
| `src/design/` | Sass of the SPA (`app.scss`, `reports.scss`, …; per-report styles in `views/finance/financial-report/`) and vendored widgets (`vendor/`); the redesign's tokens (`tokens.css`, `tokens.js`, `base.css`) and the bundled Archivo font | — |
| `src/mocks/` | Contract fixtures and a mock transport, used only by Storybook and tests ([README](../../src/mocks/README.md)) | not in the target layout (test support) |

Next to `src/`: `.storybook/` (Storybook config and decorators), `tests/` (Vitest suites, the contract test of the
fixtures, browser checks and screenshot baselines in `tests/ui/`), `vite.config.mjs`, `vitest.config.mjs`,
`playwright.config.mjs`.

## How data flows

```mermaid
flowchart LR
    URL[URL params] --> Store[store / screen composable]
    Store --> Api[src/api client]
    Api -->|POST /api/v1/reports/name<br/>X-Persona, X-Company-Id| Backend[backend]
    Backend --> Api --> Store --> View[ReportPage or screen]
    Access[src/access: actor, capabilities] --> Api
    Access --> View
```

The persona and company come from `src/access` and travel as headers; the backend scopes the data
([backend architecture](../../../backend/docs/architecture/overview.md#who-the-actor-is-temporary-and-permanent)).

## Checks

| Rule | Check | Target vs now |
|---|---|---|
| HTTP only through `src/api/` | `tests/importBoundary.test.js` | The target says "lint rule on imports"; it is a Vitest test |
| Kit components and screens import no mocks, transports or `*.json`; components never import stores (only screens use the data layer) | `tests/boundaries.test.js` | — |
| Fixtures match `openapi.yaml` | `tests/contract/fixtures.contract.test.js` (in `ui-tests`) | — |
| Every story renders, passes axe, works offline and with reduced motion; screens match baselines | `ui-tests stories`, `ui-tests screens` | — |
| Every redesign AC has a story | `tests/traceability.test.js` | — |

Commands: [`../../AGENTS.md`](../../AGENTS.md) → Checks and Storybook checks; [`../../README.md`](../../README.md).

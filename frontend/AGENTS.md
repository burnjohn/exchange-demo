# AGENTS.md — frontend (Vue 2.7 SPA)

Vue 2.7 SPA: Vue Router 3, Pinia, Bootstrap 3 + bootstrap-vue, vue-google-charts, Vite 5. It talks to the backend only
through `/api/v1` ([contract](../backend/api/openapi.yaml), [explained](../docs/architecture/api-contract.md)).

Skills: `vue2-best-practices`, `frontend-architecture`, and `security` when you touch what a persona sees.

## Where things are

| Path | What |
|---|---|
| `src/api/` | The only place that imports axios or knows the base path: `client.js` (typed calls), `http.js`, `actor.js` (persona headers) |
| `src/access/` | `store.js` (who is acting, capabilities from `/me`), `PersonaSwitcher.vue` |
| `src/reports/` | One config per report page (`financialOverview.js`, `profitBy.js`, `arpc.js`, `byCompany.js`), `index.js` registry, pure helpers (`pivot.js`, `urlState.js`, `format.js`, `shareChart.js`) |
| `src/components/` | Shared report components (`ReportPage`, `FilterPanel`, `ReportTable`, `TrendChart`, `ShareChart`, `ReportStates`, `ExportButton`) and the older widgets kept as they were (`Multiselect`, `DateSelect`, `ChartPanel`, ...) |
| `src/stores/` | Pinia: `report.js` (open report, params, rows), `reference.js` (filter lists); no persistence |
| `src/design/` | Sass (`reports.scss` scopes the per-report styles by `.report-<name>`) and vendored widgets |
| `tests/` | Vitest, env `node`: import boundary, API client, URL state, report configs, access |

## Rules

- **No business rules in the frontend.** Formulas, permissions and default filters belong to the backend. The one
  exception is `profit > 0`, a known open product question: it lives in the report configs (`profitFilter`) and is
  sent for the exchange only; components never mention profit.
- **A report is a config.** New report = a file in `reports/` + a line in `reports/index.js`; do not fork `ReportPage`.
- **Capabilities only hide UI.** The server enforces access; a buyer or seller that sends an exchange-only metric or
  filter gets 422, so configs build the request from the persona.
- **Report parameters live in the URL** (`reports/urlState.js`); a URL with parameters shows its result on open.
- **New code: Composition API** (`<script setup>`). No filters, no event bus, no `$listeners`.
- **HTTP only through `src/api/`.** `tests/importBoundary.test.js` fails on axios, `fetch` or an `/api` string elsewhere.

## Checks

| Command | What it does |
|---|---|
| `docker compose exec -T frontend npm test` | All frontend tests |
| `docker compose exec -T frontend npx vitest run tests/urlState.test.js` | One file |
| `docker compose exec -T frontend npm run build` | Production build |
| `scripts/verify.sh --scope frontend` | Tests, then the build |

For UI changes also check at http://localhost:8080 (Vite dev server behind nginx).

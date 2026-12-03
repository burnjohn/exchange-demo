---
status: accepted
date: 2026-12-02
spec: ../specs/2026-12-02-migration-to-target-architecture.md
---

# API contract (v1)

The machine-readable contract is [`backend/api/openapi.yaml`](../../backend/api/openapi.yaml); this page explains it.
If the two disagree, the YAML wins and this page is a bug. The frontend talks to the backend only through this API,
and contract tests check every response against the YAML.

Base path: `/api/v1`. There are no other routes.

## Who is asking: the actor

Every report, export, reference and company request runs on behalf of an **actor** (persona + company).

| Header | Values | Meaning |
|---|---|---|
| `X-Persona` | `exchange`, `buyer`, `seller` | The persona the request acts as |
| `X-Company-Id` | integer | The company of a buyer or seller. Ignored for `exchange` |

Rules:

- The headers are honoured only while `DEMO_PERSONA_SWITCHER=true`. When it is `false` they are ignored and the
  request gets **401**. A future sign-in replaces the switcher without changing the contract.
- No actor (no header, unknown persona, buyer or seller without a known company) gives **401**.
- For buyer and seller the server limits every query to the actor's company, whatever the filters say. Profit,
  net profit, margin, share, the other side's prices, managers, regions and endpoints are never returned, neither
  in a response nor in an export. A request that asks for them gets **422**.
- `GET /me` returns the actor and the capabilities the UI may use to hide elements. Capabilities are a
  convenience; the server enforces access on every request.

## Endpoints

| Method and path | Purpose | Personas |
|---|---|---|
| `POST /reports/{name}` | Run a named report | all (scoped) |
| `POST /reports/{name}/export` | The same report as CSV or XLSX | all (scoped) |
| `GET /me` | Current actor, capabilities, whether the switcher is on | all |
| `GET /reference/{name}` | Lists for filter controls | all (company and manager lists: exchange) |
| `GET /companies/links` | Confirmed company links | exchange |
| `POST /companies/links` | Confirm a supply + demand account pair (stores author and date) | exchange |
| `GET /companies/link-suggestions` | Pairs with similar normalized names | exchange |

Report names: `financial-overview`, `profit-by`, `arpc`, `platform-statistics`, `by-company`, `endpoint-performance`. Reference names:
`ssp-companies`, `dsp-companies`, `ssp-integration-types`, `dsp-integration-types`, `managers`, `countries`,
`country-groups`, `company-statuses`, `company-potentials`. An unknown name gives **404**. The company
endpoints answer **403** to buyer and seller (the one status beyond 401 and 422 that the spec did not name).

## Report request

One JSON body for both `/reports/{name}` and `/reports/{name}/export` (the export adds `format`: `csv` or `xlsx`).

| Field | Notes |
|---|---|
| `dateFrom`, `dateTo` | `YYYY-MM-DD`, optionally with a time |
| `dateFromComparison`, `dateToComparison`, `comparison` | Optional comparison period |
| `dimensions` | Names from the report definition (`dateMonth`, `dspCompanyName`, ...) |
| `metrics` | Names from the metric registry that the report allows (`sspSpend`, `netProfit`, ...) |
| `filters` | `[{name, operator, value}]`. `name` is an allow-listed filter of the report; this replaces the legacy free-form `field`. `value` is always bound as a parameter |
| `dateGroup` | `day`, `month`, `year`, `history` or null |
| `orderField`, `orderDirection`, `page`, `perPage`, `cacheMinutes` | As before |

The client never sends a column expression. The legacy `columns` list is split into `dimensions` and `metrics`.
`profit > 0` stays a normal filter that the frontend sends (`{name: "profit", operator: ">", value: 0}`).

## Report response

The body has the **same shape as the legacy endpoints** (Laravel paginator envelope: `current_page`, `data`,
`first_page_url`, `from`, `last_page`, `last_page_url`, `links`, `next_page_url`, `path`, `per_page`, `prev_page_url`,
`to`, `total`). It is the shape pinned by `tests/Golden/snapshots/*.json`, so a named report on equivalent
parameters returns the same bytes as before. Rows in `data` are objects keyed by dimension and metric name; with
several periods the metrics are pivoted as `<period>__<metric>` (for example `2026-36__sspSpend`). Some counters are
strings, as in legacy. Totals are weighted: percentages are computed from sums.

`endpoint-performance` adds one key to the envelope: `totals`, the Total row over all rows of the result (not only
the current page), with the same keys as a row and `Total` in the name dimension; null when there are no rows.
Its rows are the endpoints of one side, chosen by the dimensions: supply (`sspId`, `sspName`) or demand (`dspId`,
`dspName`). Mixing the two, or naming neither, is **422**. Filters: `companyId` (exchange only; the id of a
company, not of an account) and a name search, `sspName` / `dspName` with `LIKE`.

## Errors

| Status | When | Body |
|---|---|---|
| 401 | No actor, or the switcher is off | `{"message": "..."}` |
| 403 | Buyer or seller calls an exchange-only company endpoint | `{"message": "..."}` |
| 404 | Unknown report or reference name | `{"message": "..."}` |
| 422 | Unknown or forbidden dimension, metric, filter, date group, value; or a metric no table can produce | `{"message": "...", "errors": {"metrics.2": ["..."]}}` |

The error keys are request field paths. A request is never answered with 500 because a metric does not fit the
chosen statistics table.

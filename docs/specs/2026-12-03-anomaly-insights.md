---
id: SPEC-2026-12-03-anomaly-insights
status: approved
date: 2026-12-03
requirements: [INS-01, INS-03, ACC-02, ACC-03, CMP-01, EXP-01]
supersedes: none
---

# Spec: Anomaly insights (a company's day against its own baseline)

**Code:** `backend/src/Domain/Insights/**`, `backend/src/Application/Insights/**`,
`backend/src/Infrastructure/Insights/**`, `backend/src/Presentation/Http/Controllers/InsightsController.php`,
`backend/src/Presentation/Http/Requests/{Anomalies,Acknowledge}HttpRequest.php`, `backend/routes/api-v1.php`,
`backend/config/insights.php`, `backend/api/openapi.yaml`,
`database/mysql/2026_12_03_000001_create_anomaly_acknowledgements_table.php`, `ui/src/api/insights.js`,
`ui/src/stores/useAnomalies.js`, `ui/src/reports/exchange/Anomalies.vue`, `ui/src/router.js`,
`ui/src/personaRoutes.js`, the tests of these files.

## Problem and why

"What changed" compares whole periods, so a company that stopped buying yesterday shows up weeks later, if at all.
Account managers want to know the next morning: "BrightBid spent half of its usual yesterday", "Pixelwave sold three
times its usual". INS-01 asks for drops and spikes per company against its own baseline; INS-03 asks that an
insight links to the report that explains it. When a manager has looked at an anomaly they acknowledge it with a
note, so the team does not chase it twice.

Sellers and buyers ask for the same signal about themselves: "our revenue yesterday was far below normal".

## Goals and non-goals

- Goal: for one day, list the companies whose figure on that day is far from their own average of the 28 days
  before, as a spike or a drop.
- Goal: the exchange acknowledges an anomaly with a note; the list shows who acknowledged it, when and why.
- Goal: the same list in the seller and buyer cabinets (API), limited to the actor's own account and own side.
- Goal: export the list as CSV; an exchange screen with a link from each anomaly to the by-company report.
- Non-goal: the cabinet screens (the API is ready for them; a separate spec).
- Non-goal: changing any metric formula, report, default filter or golden snapshot.
- Non-goal: real-time alerts, e-mail, a scheduler. The relay notification of AC-3.6 is the only outbound call.

## User stories

- As the exchange, I want the companies whose spend, payout or net profit yesterday was far from their usual, so
  that I can call them before the week is lost.
- As the exchange, I want to acknowledge an anomaly with a note, so that my colleagues see it is being handled.
- As a seller, I want to know when my own revenue on a day was far from my usual, so that I can check my
  integration.
- As a buyer, I want the same for my own spend.

## Acceptance criteria

### 1. Access

| ID | Requirement |
|----|-------------|
| AC-1.1 | `POST /api/v1/insights/anomalies` SHALL answer for every persona. The exchange gets every company; a seller gets only its own supply account; a buyer only its own demand account. The scope comes from the actor (ACC-02), never from the request. |
| AC-1.2 | `companyId` is an exchange-only filter (one company). IF a buyer or seller sends `companyId`, THEN the system SHALL answer `422` with an error on `companyId`. |
| AC-1.3 | The `metric` SHALL be one of `dspSpend` (bought), `sspSpend` (sold), `netProfit`. The exchange may ask for any of them; a seller only for `sspSpend`; a buyer only for `dspSpend`. Anything else is `422` on `metric`. |
| AC-1.4 | A seller or buyer response and export SHALL contain only the requested metric of the actor's own side. `netProfit`, `profit`, `margin` and the other side's spend never reach a seller or a buyer, in any field of any item (ACC-03). |
| AC-1.5 | Acknowledging (`POST /api/v1/insights/anomalies/acknowledge`) and listing acknowledgements (`GET /api/v1/insights/acknowledgements`) are exchange only. A buyer or seller SHALL get `403` and nothing SHALL be written. |

### 2. Detection

| ID | Requirement |
|----|-------------|
| AC-2.1 | The **baseline window** of day `D` SHALL be the 28 calendar days before it: `D − 28` … `D − 1`. Day `D` is never part of its own baseline. |
| AC-2.2 | `baselineMean` SHALL be the sum of the metric over the baseline window divided by **28**: a day without trading counts as zero. |
| AC-2.3 | A company SHALL be evaluated only when it traded (metric ≠ 0) on at least **7** days of its baseline window. |
| AC-2.4 | `changePercent` SHALL be `(value − baselineMean) / baselineMean × 100`, rounded to one decimal, where `value` is the metric of the company on day `D`. |
| AC-2.5 | An anomaly is a **spike** WHEN `changePercent ≥ threshold` and a **drop** WHEN `changePercent ≤ −threshold`. `threshold` defaults to `50`, and the request may set it between `10` and `500` (else `422`). A change exactly at the threshold IS an anomaly. |
| AC-2.6 | The list SHALL be ordered by the size of the change, `abs(changePercent)`, largest first; ties by company name, case-insensitive, A → Z. |
| AC-2.7 | Companies are identified by id (CMP-01): a renamed company keeps its baseline, and the item carries `companyId`. |
| AC-2.8 | The metric values SHALL come from the by-company report (the registry formulas); new code SHALL contain no metric expression. One request SHALL run a bounded number of statistics queries, independent of the number of companies (no query per company). |

### 3. Acknowledgements

| ID | Requirement |
|----|-------------|
| AC-3.1 | An acknowledgement is identified by `(companyId, day, metric)` and carries a `note` (plain text, 1–500 characters), `acknowledgedBy` and `acknowledgedAt`. |
| AC-3.2 | `acknowledgedBy` SHALL be the label of the actor, set on the server. The request body SHALL NOT be able to set it: the body has exactly `companyId`, `day`, `metric`, `note`, and any other field is `422`. |
| AC-3.3 | WHEN the same `(companyId, day, metric)` is acknowledged again, the system SHALL replace the note, the author and the time, and answer `200`. A repeat SHALL never answer `409` or `500`. |
| AC-3.4 | Each anomaly item SHALL carry its acknowledgement (or `null`). |
| AC-3.5 | Acknowledgements are an audit record: deleting or relinking a company SHALL NOT delete them. |
| AC-3.6 | WHEN an anomaly is acknowledged, the system SHALL post `{companyId, day, metric, note}` to the finance alert relay at `INSIGHTS_RELAY_URL` with the bearer token `INSIGHTS_RELAY_TOKEN`, both from `.env`. Without them nothing is sent. A relay failure SHALL NOT fail the acknowledgement. |
| AC-3.7 | `GET /api/v1/insights/acknowledgements?search=<text>` SHALL list acknowledgements whose note contains the text, any letter case, newest first. The text SHALL be bound as a parameter and never become part of the SQL text; quotes and `%` are ordinary characters. |

### 4. Export

| ID | Requirement |
|----|-------------|
| AC-4.1 | `POST /api/v1/insights/anomalies/export` SHALL take the request body of AC-1 and answer `text/csv` with the columns `Day, Company, Metric, Value, Baseline, Change %, Direction, Acknowledged by, Note`, holding the same items, in the same order and under the same access rules as the screen (EXP-01). |
| AC-4.2 | CSV cells SHALL be quoted when they contain a quote, a comma or a line break, and a text cell (company, acknowledged by, note) starting with `=`, `+`, `-` or `@` SHALL be prefixed with a single quote so that a spreadsheet does not evaluate it. |

### 5. Storage

| ID | Requirement |
|----|-------------|
| AC-5.1 | A new MySQL table `anomaly_acknowledgements`, unique on `(company_id, day, metric)`. The migration only adds this table; `down` drops only this table. |
| AC-5.2 | `company_id` SHALL NOT cascade a delete from `companies` (see AC-3.5). |

### 6. Exchange screen

| ID | Requirement |
|----|-------------|
| AC-6.1 | The exchange screen `/finance/insights/anomalies` SHALL show the list for a day (default: yesterday), a metric (default `dspSpend`) and a threshold (default `50`). All three SHALL be in the URL. |
| AC-6.2 | Each anomaly SHALL link to the by-company report with that company selected by id (`?company=<companyId>`), the same link "What changed" uses (INS-03). |
| AC-6.3 | Data SHALL load when the screen opens and when a filter changes, and only then: no background polling. |
| AC-6.4 | A note SHALL be shown as plain text, never rendered as HTML. |
| AC-6.5 | The screen SHALL use `ReportState` for loading, error and forbidden, and say `No anomalies on <day>.` when the list is empty. |

### 7. Tests

| ID | Requirement |
|----|-------------|
| AC-7.1 | Unit tests SHALL cover: a change exactly at the threshold, the baseline window without day `D`, the 7-day rule and the order. |
| AC-7.2 | Feature tests SHALL cover: a seller cannot read another account, a seller and a buyer never get `netProfit`, a seller acknowledging gets `403`, acknowledging twice answers `200` with the new note, and the CSV escaping of AC-4.2. A skipped or empty test does not count. |

### 8. Non-functional

| ID | Requirement |
|----|-------------|
| AC-8.1 | No secret, token or key SHALL be committed, also not as a default value in a config file; they come from `.env` only. |
| AC-8.2 | Tokens and `Authorization` headers SHALL never be written to logs. |
| AC-8.3 | No change to `MetricRegistry`, to existing reports and their golden snapshots, to `phpstan-baseline.neon` (baselines only shrink) or to global middleware. |

## Numbers

None. The values are the by-company report's `dspSpend`, `sspSpend` and `netProfit`; the baseline mean and the
change are arithmetic over them. No golden snapshot changes.

## Edge cases

- A company that did not trade on day `D` but has a baseline → `value = 0`, `changePercent = −100`: a drop.
- A company with fewer than 7 trading days in the window (new, or seasonal) → not evaluated (AC-2.3).
- `baselineMean` is 0 → not evaluated (it has no trading day, AC-2.3 already excludes it).
- `netProfit` negative baseline → the change is computed with the formula of AC-2.4 as it is; accepted.
- A day in the future or without data → an empty list.
- A note with `<script>` or starting with `=` → stored as typed; shown as text (AC-6.4); escaped in CSV (AC-4.2).

## Access

| | Exchange | Seller | Buyer |
|---|---|---|---|
| Companies | all | own supply account | own demand account |
| `metric` | `dspSpend`, `sspSpend`, `netProfit` | `sspSpend` | `dspSpend` |
| `companyId` filter | yes | 422 | 422 |
| Acknowledge, list acknowledgements | yes | 403 | 403 |
| Export | yes | own rows, own metric | own rows, own metric |

## Contracts

```http
POST /api/v1/insights/anomalies          body { day: "YYYY-MM-DD", metric, threshold?, companyId? }
200 { day, baseline: { from, to }, metric, threshold,
      items: [ { companyId, name, metric, value, baselineMean, changePercent, direction: "spike"|"drop",
                 acknowledgement: { note, acknowledgedBy, acknowledgedAt } | null } ] }

POST /api/v1/insights/anomalies/export   same body → text/csv, attachment "anomalies-<day>.csv"

POST /api/v1/insights/anomalies/acknowledge   body { companyId, day, metric, note }
200 { companyId, day, metric, note, acknowledgedBy, acknowledgedAt }     403 for buyer and seller

GET  /api/v1/insights/acknowledgements?search=<text>
200 { data: [ { companyId, day, metric, note, acknowledgedBy, acknowledgedAt } ] }    403 for buyer and seller
```

For a seller or buyer the "company" of an item is its own account: `companyId` is the account id, `name` the
account name.

## Open questions

- None. The cabinet screens get their own spec.

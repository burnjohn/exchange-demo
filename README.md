# AdExchange Financial Reporting

The finance part of an ad-exchange admin panel. It answers three questions: **what sellers sold**, **what buyers
bought** and **how much the exchange earned** in between, by company, region, manager and period.

The project is a demo and a template for AI-assisted engineering workshops (spec-driven development, agent
harness, AI review). All data is synthetic and there is no real sign-in, so never deploy it to a public host.
To start your own copy, click **Use this template** on GitHub.

## What the app does

An ad exchange sits between **sellers** (SSP: publishers, games, video platforms that sell ad traffic) and
**buyers** (DSP: companies that buy that traffic). For every deal the exchange pays the seller, charges the buyer
and keeps the difference. This app turns those deals into financial reports.

| Report | What you see |
|---|---|
| **Financial Report** | Buyer spend, seller payout, gross and net profit per period, cut by buyer, seller, region or company; Total and Average columns, margin % and share %, a trend chart of the top companies and a share chart |
| **By company** | A company that both buys and sells shown as one row: what it sold, what it bought and what the exchange earned on both sides |
| **Profit by** | Profit per account manager, BizDev or integration type, per period, for the buy or the sell side |
| **ARPC** | Average revenue per company by priority (high / medium / low) and by manager; values above average are highlighted |

On every report you can:

- choose the period and the granularity (day, week, month);
- filter by company, manager, region and other fields;
- show or hide columns and sort the table;
- export exactly what is on screen to **CSV** or **XLSX**.

### Three personas, one set of data

A switcher in the header changes the persona. It stands in for sign-in in the demo.

| Persona | Who | Sees | Never sees |
|---|---|---|---|
| **Exchange** | Finance, account managers, BizDev | Everything: both sides of every company, profit, margin, share | — |
| **Buyer** | A DSP company, self-service | Only its own purchases: spend, volume, trend | Seller payouts, exchange profit and margin, other companies |
| **Seller** | An SSP company, self-service | Only its own sales: revenue, volume, trend | Buyer prices, exchange profit and margin, other companies |

The server enforces access: a buyer request that asks for margin is rejected with `422`, not just hidden in the UI.

### In progress

A redesigned report UI (new UI kit, a Totals and a By-period view, personal cabinets for buyers and sellers) is
built in Storybook on mock data (`make storybook`). Its connection to the real API is planned in
[docs/plans/2026-12-02-financial-report-redesign.md](docs/plans/2026-12-02-financial-report-redesign.md).

## Architecture

```mermaid
flowchart LR
    user(["👤 User<br/>exchange · buyer · seller"])

    subgraph web["nginx · :8080"]
        direction TB
        spa["<b>Frontend</b><br/>Vue 2.7 SPA<br/>one config per report"]
    end

    subgraph api["Backend · Laravel 12 · onion layers"]
        direction TB
        pres["<b>Presentation</b><br/>HTTP, validation<br/>against the allow-list"]
        app["<b>Application</b><br/>RunReport use case<br/>scopes to the actor"]
        dom["<b>Domain</b><br/>MetricRegistry: one formula per metric<br/>report definitions, access rules"]
        infra["<b>Infrastructure</b><br/>ClickHouse queries, export"]
        pres --> app --> dom
        app --> infra
        infra -. "uses metrics from" .-> dom
    end

    subgraph data["Data"]
        direction TB
        mysql[("<b>MySQL 8</b><br/>companies, accounts,<br/>endpoints, managers")]
        ch[("<b>ClickHouse 24.8</b><br/>raw statistics +<br/>monthly / yearly views")]
        mysql -- "dictionaries<br/>refresh ~1 min" --> ch
    end

    user --> spa
    spa -- "POST /api/v1/reports/{name}<br/>persona headers" --> pres
    infra -- "aggregations" --> ch
    infra -- "reference data" --> mysql
```

**How a report is built:**

1. The SPA builds the request from the report's config and sends it to `/api/v1`, the only bridge between the
   frontend and the backend ([OpenAPI contract](backend/api/openapi.yaml)).
2. The backend checks every column and filter against the report's allow-list, then limits the request to what
   the current persona may see.
3. The infrastructure layer picks the smallest suitable ClickHouse table (raw, monthly or yearly) and compiles
   metrics from the domain `MetricRegistry`. A metric formula exists in exactly one place.
4. Rows are pivoted into per-period columns with totals, averages and percentages. Totals are weighted: ratios
   come from sums, not averages. The export runs the same use case, so the file always equals the screen.

**Where the data lives:**

- **MySQL** holds reference data: companies, their buyer and seller accounts and the links between them,
  endpoints, managers.
- **ClickHouse** holds statistics: the raw `platform_statistics` table and aggregating materialized views.
  Company names, managers and statuses are resolved at query time through dictionaries that ClickHouse loads from
  MySQL by itself.

How the parts fit together: [docs/architecture/target-architecture.md](docs/architecture/target-architecture.md); layers and rules inside a part: [backend](backend/docs/architecture/overview.md), [ui](ui/docs/architecture/overview.md), [database](database/docs/architecture/overview.md).

## Tech stack

| Part | Technology |
|---|---|
| Frontend | Vue 2.7, Vue Router 3, Pinia 2, Vite 5, Storybook (redesigned UI) |
| Backend | PHP 8.4, Laravel 12, ClickHouse query builder, `maatwebsite/excel` for exports |
| Data | MySQL 8.0 (reference data), ClickHouse 24.8 (statistics) |
| Infrastructure | Docker Compose: `web` (nginx), `ui` (Vite), `backend` (php-fpm), `mysql`, `clickhouse` |
| Quality | PHPUnit 11 against real databases, golden snapshots of the numbers, PHPStan level 5, Pint, Vitest, Playwright |

## Getting started

You need Docker (Desktop or Engine + Compose v2) with **at least 4 GB of RAM**, `make`, and free ports 8080, 5173,
33306 and 18123.

```bash
git clone <your-copy-of-this-repo> exchange-workshop
cd exchange-workshop
make up      # builds images, installs dependencies, creates the databases, seeds ~14 months of statistics
make logs    # follow the first start (a few minutes)
```

Then open **http://localhost:8080** → **Finance → Financial Report**.

| What | Where |
|---|---|
| App | http://localhost:8080 |
| API | http://localhost:8080/api/v1/… |
| Vite dev server (hot reload) | http://localhost:5173 |
| Storybook (redesigned UI) | http://localhost:6006, after `make storybook` |
| MySQL | `localhost:33306`, user `workshop`, password `secret` |
| ClickHouse HTTP | http://localhost:18123, user `workshop`, password `secret` |

### Everyday commands

| Command | What it does |
|---|---|
| `make up` / `make down` | Start or stop the stack |
| `make fresh` | Recreate both databases and regenerate the demo data |
| `make test` | Backend tests on separate test databases (your demo data stays intact) |
| `make storybook` | The redesigned UI on mock data |
| `make shell` | A shell in the PHP container |
| `scripts/verify.sh --full` | Every check: code style, static analysis, all tests, frontend build |

## Project structure

```
exchange-workshop/
├── ui/           Vue SPA: report configs, screens, UI kit, Storybook; README.md and docs/
├── backend/      Laravel API in onion layers (src/), OpenAPI contract (api/openapi.yaml), tests; README.md and docs/
├── database/     MySQL migrations, ClickHouse schema and dictionaries, demo seed; README.md and docs/
├── docs/         shared docs: product, overall architecture, design, specs and plans
├── docker/       images and configs for the stack
└── scripts/      verify.sh (all checks) and ship.sh (open a PR)
```

## Documentation

| Read | When |
|---|---|
| [docs/README.md](docs/README.md) | The index of all documentation |
| [docs/product/personas.md](docs/product/personas.md) | Who uses the app and what each persona may see |
| [docs/product/user-scenarios.md](docs/product/user-scenarios.md) | Scenarios for every persona (`UC-NN`) |
| [docs/architecture/target-architecture.md](docs/architecture/target-architecture.md) | How the three parts fit together and the checks that keep them apart |
| [ui/README.md](ui/README.md), [backend/README.md](backend/README.md), [database/README.md](database/README.md) | Each part: what it is, where to look, and every document about it |
| [docs/process/workflow.md](docs/process/workflow.md) | How work runs with AI agents: spec → plan → lanes → review → PR |
| [AGENTS.md](AGENTS.md) | Rules and commands for AI agents working in this repo |

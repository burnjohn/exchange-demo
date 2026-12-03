# backend

The Laravel API of Exchange Financial Reporting (Laravel 12, PHP 8.4): business rules, metrics, who may see what,
named reports and export over `/api/v1`. Code lives in `src/` (namespace `Exchange\`) in four onion layers:
Domain, Application, Infrastructure, Presentation. The UI talks to it only through the
[OpenAPI contract](api/openapi.yaml); it reads MySQL and ClickHouse, whose schemas live in the
[database part](../database/README.md).

Everything runs in Docker from the repository root (`make up`; the API is behind nginx at
http://localhost:8080/api/v1). Rules and commands for agents: [AGENTS.md](AGENTS.md).

## Where to look

| You need… | Look in |
|---|---|
| A metric formula | `src/Domain/Reporting/MetricRegistry.php` (the only place a metric is defined) |
| A named report: its dimensions, metrics, filters, personas | `src/Domain/Reporting/Reports/` |
| Who may see what (persona, company scope) | `src/Domain/Access/AccessPolicy.php` |
| A use case | `src/Application/` |
| How a report becomes ClickHouse SQL, which table it reads | `src/Infrastructure/ClickHouse/` (`MetricCompiler`, `TableSelector`, `ClickHouseStatisticsStore`) |
| Eloquent models of the MySQL tables | `src/Infrastructure/Persistence/Models/` |
| An endpoint, its validation | `routes/api-v1.php`, `src/Presentation/Http/` |
| The HTTP contract | [`api/openapi.yaml`](api/openapi.yaml), explained in [api-contract.md](../docs/architecture/api-contract.md) |
| Layer rules as code | [`deptrac.yaml`](deptrac.yaml) |
| Tests | `tests/` (`Unit`, `Feature`, `Contract`, `Architecture`, `Golden`; suites in [`phpunit.xml`](phpunit.xml)) |
| Why the code is arranged like this | [docs/architecture/overview.md](docs/architecture/overview.md) |

## Documents about this module

| Document | Read when |
|---|---|
| [AGENTS.md](AGENTS.md) | Before you change anything here: layers, how a request flows, rules (one formula per metric, no client strings in SQL, margin stays inside), tests |
| [INSIGHTS.md](INSIGHTS.md) | Before you debug: lessons from earlier sessions |
| [docs/README.md](docs/README.md) | The index of this part's own docs |
| [docs/architecture/overview.md](docs/architecture/overview.md) | Onion layers, the `src/` layout now vs target, domain concepts, the actor resolver, checks |
| [../docs/architecture/api-contract.md](../docs/architecture/api-contract.md) | You change an endpoint: the `/api/v1` contract in words, persona headers, error shapes |
| [../docs/architecture/target-architecture.md](../docs/architecture/target-architecture.md) | How the backend relates to the UI and the database, and which checks keep the parts apart |
| [../docs/specs/abstract-project-spec.md](../docs/specs/abstract-project-spec.md) | Requirement IDs the backend implements (RPT, CMP, ACC, EXP, NFR) and the product constraints |
| [../docs/specs/2026-12-02-migration-to-target-architecture.md](../docs/specs/2026-12-02-migration-to-target-architecture.md) | The refactoring steps R0–R8 that built this layout, and which numbers may change |
| [../docs/specs/2026-12-02-financial-report-redesign.md](../docs/specs/2026-12-02-financial-report-redesign.md) | The report definitions the redesigned UI needs from `/api/v1` (phase B) |
| [../docs/handoff/2026-12-03-redesign-phase-b.md](../docs/handoff/2026-12-03-redesign-phase-b.md) | What the backend still lacks for phase B of the redesign |
| [../docs/product/personas.md](../docs/product/personas.md) | What exchange, buyer and seller may see |
| [../docs/product/user-scenarios.md](../docs/product/user-scenarios.md) | Scenarios (`UC-NN`) a feature test or a golden case refers to |
| [../database/docs/architecture/data-model.md](../database/docs/architecture/data-model.md) | Which table, view or dictionary a query reads |
| Skills `onion-architecture`, `laravel-best-practices`, `clickhouse-best-practices`, `security`, `phpunit-testing` (in [`../.claude/skills/`](../.claude/skills/)) | You write backend code or tests |

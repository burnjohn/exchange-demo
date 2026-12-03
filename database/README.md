# database

The data part of Exchange Financial Reporting: the MySQL schema of reference data (companies, their supply and
demand accounts, endpoints, managers, SWYM deals), the ClickHouse schema of statistics (raw table, materialized
views, dictionaries that read MySQL), the synthetic demo seed and the schema tests. It holds no application code;
the [backend](../backend/README.md) loads the migrations and the seed from here and reads both databases through
its infrastructure layer.

Everything runs in Docker from the repository root: `make up` creates and seeds both databases on first start,
`make fresh` recreates them. Rules and commands for agents: [AGENTS.md](AGENTS.md).

## Where to look

| You need… | Look in |
|---|---|
| A MySQL table or column | [`mysql/`](mysql/) (Laravel migrations), described in [data-model.md](docs/architecture/data-model.md#mysql-reference-data-people-edit) |
| The ClickHouse statistics table or a materialized view | [`clickhouse/02_platform_statistics.sql`](clickhouse/02_platform_statistics.sql), described in [data-model.md](docs/architecture/data-model.md#clickhouse-statistics-appended-and-aggregated) |
| A ClickHouse dictionary (how statistics reach accounts and companies) | [`clickhouse/01_dictionaries.sql`](clickhouse/01_dictionaries.sql) |
| Demo data: which companies, cases and months exist | [`seed/`](seed/) and [AGENTS.md → Where things are](AGENTS.md#where-things-are) |
| Checks of the schema and the seed | [`tests/`](tests/) (`Database` suite) |
| Why the part looks like this | [docs/architecture/overview.md](docs/architecture/overview.md) |

## Documents about this module

| Document | Read when |
|---|---|
| [AGENTS.md](AGENTS.md) | Before you change anything here: rules (ids not names, views on the raw table, the seed as product) and commands |
| [INSIGHTS.md](INSIGHTS.md) | Before you debug a schema or seed problem: lessons from earlier sessions |
| [docs/README.md](docs/README.md) | The index of this part's own docs |
| [docs/architecture/overview.md](docs/architecture/overview.md) | Layout, principles, how the backend loads this part, target vs now |
| [docs/architecture/data-model.md](docs/architecture/data-model.md) | What every table, view and dictionary stores |
| [../docs/architecture/target-architecture.md](../docs/architecture/target-architecture.md) | How the database part relates to the backend and the UI, and which checks keep the parts apart |
| [../docs/specs/2026-12-02-migration-to-target-architecture.md](../docs/specs/2026-12-02-migration-to-target-architecture.md) | The refactoring that produced this part (R1 three parts, R7 company identity by id) and which numbers may change |
| [../docs/specs/abstract-project-spec.md](../docs/specs/abstract-project-spec.md) | Product constraints on data: CON-07 synthetic seed, DEMO-AC-3 seed cases, NFR-01 golden parity, NFR-02 performance |
| [../docs/product/personas.md](../docs/product/personas.md) | Which data each persona may see (the seed must cover each case) |
| Skills `mysql-table-design`, `clickhouse-best-practices` (in [`../.claude/skills/`](../.claude/skills/)) | You design a table, a view, a dictionary or a ClickHouse query |

# AGENTS.md — Exchange Financial Reporting

Finance part of an ad-exchange admin: reports on what sellers (SSP) sold, what buyers (DSP) bought and what the
exchange earned. Demo project and template for AI-assisted engineering workshops.

**Three parts, one repository:** `ui/` (Vue 2.7 SPA), `backend/` (Laravel API in onion layers under
`backend/src`, namespace `Exchange\`) and `database/` (MySQL migrations, ClickHouse SQL, seed, schema tests). The
only bridge between the SPA and the API is `/api/v1` ([openapi.yaml](backend/api/openapi.yaml)). The layers and what
goes where: [docs/architecture/target-architecture.md](docs/architecture/target-architecture.md) (cross-cutting) and each
part's `docs/architecture/overview.md`. The legacy code
(`app/`, `Modules/`, `/web-api`, `resources/js`) is gone: `NoLegacyTest` keeps it that way.

## Every task: three mandatory steps

1. **Before you read or change code in a module, `Read` that module's `AGENTS.md`**
   ([backend/](backend/AGENTS.md), [ui/](ui/AGENTS.md), [database/](database/AGENTS.md)). They are not loaded automatically.
2. **Before your final answer, run the `engineering-insights` skill** if the task surfaced anything non-obvious
   (a bug cause, a trap, code that contradicts docs). This applies to every task, including "just explain" and
   investigations. Writing `INSIGHTS.md` is allowed even when you were told not to change application code. This includes findings reported by subagents: read-only subagents can't write,
   so the orchestrating session records them. If nothing qualifies, say "no new insights" in the answer.
3. **Decisions report.** At the end of any implementation task (you changed code, tests, schema or config),
   add a section `## Decisions I made` listing every decision you made on your own: limits, rounding,
   ordering, defaults, error handling, naming of anything public, behavior for edge cases the task did not
   specify. One line each: the decision and why. If you made none, write `## Decisions I made` followed by
   "none". Gaps an agent fills silently become invisible bugs; this list is what the reviewer checks.

## How work runs

A main session and a few helpers, not a factory: [docs/process/workflow.md](docs/process/workflow.md). The main
session writes the spec (`/write-spec`), then after `/clear` the plan (`/write-plan`), then runs it under
`/goal` (`/run-plan`) with `backlog.md` and `DECISIONS.md`. Modes: Quick (do it yourself), Small (the main
session works the backlog), Big (one `implementer` per lane: code + tests, recreated on hand-off; lanes in
parallel only when independent). One read-only `reviewer` is the gate: ACs, code and architecture, at most 3
rounds. Push and PR via `scripts/ship.sh`; agents never merge and never start other agents.

## Commands

Everything runs in Docker. Start with `make up`; the UI is at http://localhost:8080.

| Command | What it does |
|---|---|
| `make up` / `make down` | Start or stop the stack (first start seeds demo data, a few minutes) |
| `make test` | PHPUnit on separate `workshop_test` databases: the code suites, then the golden snapshots |
| `make golden` / `make golden-update` | Golden snapshots only / rewrite them (commit a diff only with the spec that approves it) |
| `make lint` | Pint (code style) |
| `make stan` | PHPStan / Larastan level 5 |
| `make fresh` | Recreate both databases and regenerate demo data |
| `make build` | Production frontend build |
| `make storybook` | Storybook of the report UI at http://localhost:6006, on mock data (no backend, database or network) |
| `make ui-tests` | Static Storybook build, then in the `ui-tests` container: every story (render, play, axe, reduced motion, offline) and the screen screenshots |
| `make screens-update` | Rewrite the screenshot baselines in `ui/tests/ui/__screenshots__/` (review the PNGs in the PR) |
| `scripts/verify.sh [--scope backend\|ui\|db] [--full]` | The one check for agents, pre-push and CI; ends with `VERIFY OK` (every scope first checks doc links; ui: Vitest, build, Storybook build, story checks, screenshots, traceability) |
| `scripts/ship.sh --plan docs/plans/<plan>.md` | Verify, push, open the PR from the spec/plan/verify report, watch CI when the repo has a workflow; ends with `SHIP OK` |
| `scripts/run-cost.sh [<session-id>…]` | Cost of a run from the session transcripts, main session and subagents: tokens by class, API price, agents per type |

Before saying "done", run `scripts/verify.sh` (`--full` before shipping) and show its last line. Only
`VERIFY OK` counts; the script itself checks exit codes and that tests really ran.

## Skills: which to load for which code

Skills live in `.claude/skills/`. They usually load automatically; load them explicitly if they did not.

| You are writing… | Skills |
|---|---|
| Backend PHP: controllers, requests, services, DTOs | `laravel-best-practices`, `onion-architecture` |
| Domain logic: metrics, reports, access, companies | `onion-architecture`, `security` |
| Queries to ClickHouse, metric formulas, report SQL | `clickhouse-best-practices`, `security` |
| MySQL schema, migrations, seed | `mysql-table-design` |
| PHP tests | `phpunit-testing` |
| Vue components, stores, router | `vue2-best-practices`, `frontend-architecture` |
| Anything touching personas, exports or API responses | `security` |
| Diagrams in docs and specs | `mermaid-diagram` |
| What a screen, report or chart shows, to whom, and how (before styling or code) | `product-designer`, then `ui-ux-pro-max` for the look |

**UI check, not e2e.** The project has no end-to-end suite: never write Playwright/Cypress test files or an e2e
lane. What a persona sees in the running app is checked by the `ui-check` skill: the main session opens
http://localhost:8080 through the Playwright MCP (`.mcp.json`) and walks the spec's screen scenarios.

**Process skills:** `engineering-insights` runs **without being asked** whenever you find something non-obvious
(it writes the touched module's `INSIGHTS.md`); `workflow-retro` runs **only when a person asks**, outside the
pipeline (it writes `docs/retros/` and proposes `INSIGHTS.md` curation without applying it).

## Rules you will not find in the code

- **Numbers are the contract.** Never change a metric formula, an aggregation or a default filter as a side
  effect. That needs a spec and a product decision (PDR).
- **Margin stays inside the exchange.** Profit, margin, share and the other side's prices never reach a buyer or
  seller response or export. The scope comes from the actor, never from a request filter.
- **No client strings in SQL.** Columns and filters must be on an allow-list; never pass request input into a raw
  expression.
- **Ids, not names.** New code refers to companies by id. Names are labels.
- **One formula per metric.** A metric is defined once, in the domain `MetricRegistry`
  (`backend/src/Domain/Reporting`); `MetricCompiler` compiles it for each statistics table. Never write a metric
  expression into a model or a query.
- **Baselines only shrink.** Never add entries to `phpstan-baseline.neon`; fix the error instead.
- **Totals are weighted.** Percentages in Total are computed from sums, not averaged.

## Do not touch

- `vendor/`, `node_modules/`, `public/build/`: generated.
- `ui/dist/`: generated by `make build`.
- `backend/api/openapi.yaml`: the contract; change it with the code that implements it, never silently.
- `phpstan-baseline.neon`: shrink only.
- Seed numbers that tests or golden snapshots rely on: change them only together with those tests.

## Gotchas

- ClickHouse dictionaries refresh from MySQL about once a minute. Tests reload them explicitly.
- Tests clean MySQL with `DatabaseTruncation`, not transactions: ClickHouse reads MySQL over its own connection.
- Some columns reference dictionaries that do not exist in this sandbox (`tz_new`, `formats`, `sa_deviceType`,
  `sa_swym_integration`). Selecting them fails.
- The frontend always adds `profit > 0`, so loss-making companies are hidden. This is a known open product question.

## Where things are

| Read when… | Document |
|---|---|
| You need any doc: the index of all documentation | [docs/README.md](docs/README.md) |
| You start a feature or need the product goals | [docs/specs/abstract-project-spec.md](docs/specs/abstract-project-spec.md) |
| You touch who sees what | [docs/product/personas.md](docs/product/personas.md) |
| You write or check a scenario | [docs/product/user-scenarios.md](docs/product/user-scenarios.md) |
| You decide where code goes | [docs/architecture/target-architecture.md](docs/architecture/target-architecture.md), then the part's own: [backend](backend/docs/architecture/overview.md), [ui](ui/docs/architecture/overview.md), [database](database/docs/architecture/overview.md) |
| You need what the databases store | [database/docs/architecture/data-model.md](database/docs/architecture/data-model.md) |
| You work on the refactoring (steps R0–R8) | [docs/specs/2026-12-02-migration-to-target-architecture.md](docs/specs/2026-12-02-migration-to-target-architecture.md) |
| You run a task through the pipeline | [docs/process/workflow.md](docs/process/workflow.md) |
| You work in a module | the `AGENTS.md` in that module's folder; its `README.md` lists every document about the module |

Module instructions: [backend/AGENTS.md](backend/AGENTS.md) (layers, reporting engine),
[ui/AGENTS.md](ui/AGENTS.md) (SPA), [database/AGENTS.md](database/AGENTS.md) (schemas and seed).

## Before you finish

Update the docs your change makes stale; [docs/README.md](docs/README.md) says where things belong. Pages that
must change with the code (the API contract, a module rule you broke) change in the same slice; the rest is
docs sync after merge.

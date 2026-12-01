# AGENTS.md — Exchange Financial Reporting

Finance part of an ad-exchange admin: reports on what sellers (SSP) sold, what buyers (DSP) bought and what the
exchange earned. Demo project and template for AI-assisted engineering workshops.

**The code is legacy; the docs describe the target.** Today the backend lives in `app/` + `Modules/Statistic/`
and the frontend in `resources/js/`. The target is three separate parts (`frontend/`, `backend/` with onion layers,
`database/`), described in [docs/architecture/target-architecture.md](docs/architecture/target-architecture.md).
New code follows the target, and legacy code is not copied.

## Every task: three mandatory steps

1. **Before you read or change code in a module, `Read` that module's `AGENTS.md`**
   ([Modules/Statistic/](Modules/Statistic/AGENTS.md) for `app/` and `Modules/`, [resources/js/](resources/js/AGENTS.md),
   [database/](database/AGENTS.md)). They are not loaded automatically.
2. **Before your final answer, run the `engineering-insights` skill** if the task surfaced anything non-obvious
   (a bug cause, a trap, code that contradicts docs). This applies to every task, including "just explain" and
   investigations. Writing `INSIGHTS.md` is allowed even when you were told not to change application code. This includes findings reported by subagents: read-only subagents can't write,
   so the orchestrating session records them. If nothing qualifies, say "no new insights" in the answer.
3. **Decisions report.** At the end of any implementation task (you changed code, tests, schema or config),
   add a section `## Decisions I made` listing every decision you made on your own: limits, rounding,
   ordering, defaults, error handling, naming of anything public, behavior for edge cases the task did not
   specify. One line each: the decision and why. If you made none, write `## Decisions I made` followed by
   "none". Gaps an agent fills silently become invisible bugs; this list is what the reviewer checks.

Steps 2 and 3 are enforced by a Stop hook (`.claude/hooks/task-gates.py`): a session that skips them is sent
back once before it can finish.

## Commands

Everything runs in Docker. Start with `make up`; the UI is at http://localhost:8080.

| Command | What it does |
|---|---|
| `make up` / `make down` | Start or stop the stack (first start seeds demo data, a few minutes) |
| `make test` | PHPUnit on separate `workshop_test` databases |
| `make lint` | Pint (code style) |
| `make stan` | PHPStan / Larastan level 5 |
| `make fresh` | Recreate both databases and regenerate demo data |
| `make routes` | Regenerate `resources/js/routes.json` after changing API routes |
| `make build` | Production frontend build |

Before saying "done", run `make lint`, `make stan` and `make test`, and check that they really ran: read the
exit code and the test count.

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

**Process skills** (not tied to a kind of code):

| Skill | When it runs |
|---|---|
| `engineering-insights` | **Yourself, without being asked**, at the end of any substantive task, or the moment you find something non-obvious: a trap, a surprising behavior, code that contradicts the docs. It writes to the touched module's `INSIGHTS.md`. Writing nothing is fine if nothing qualifies |
| `workflow-retro` | **Only when a person asks** ("run a retro", `/workflow-retro`), right after a multi-agent pipeline run. After every full pipeline run, end by offering it. It writes `docs/retros/ledger/` and `docs/retros/runs/*.json`, and it proposes `INSIGHTS.md` curation (promote, remove) without applying it |

## Rules you will not find in the code

- **Numbers are the contract.** Never change a metric formula, an aggregation or a default filter as a side
  effect. That needs a spec and a product decision (PDR).
- **Margin stays inside the exchange.** Profit, margin, share and the other side's prices never reach a buyer or
  seller response or export. The scope comes from the actor, never from a request filter.
- **No client strings in SQL.** Columns and filters must be on an allow-list; never pass request input into a raw
  expression.
- **Ids, not names.** New code refers to companies by id. Names are labels.
- **One formula per metric.** Until there is a metric registry, a metric change goes into all five
  `PlatformStatistics*` models.
- **Baselines only shrink.** Never add entries to `phpstan-baseline.neon`; fix the error instead.
- **Totals are weighted.** Percentages in Total are computed from sums, not averaged.

## Do not touch

- `vendor/`, `node_modules/`, `public/build/`: generated.
- `resources/js/routes.json`: regenerate it with `make routes`; never edit it by hand.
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
| You decide where code goes | [docs/architecture/target-architecture.md](docs/architecture/target-architecture.md) |
| You work in a module | the `AGENTS.md` in that module's folder |

Module instructions: [Modules/Statistic/AGENTS.md](Modules/Statistic/AGENTS.md) (backend reporting),
[resources/js/AGENTS.md](resources/js/AGENTS.md) (frontend), [database/AGENTS.md](database/AGENTS.md) (schemas and
seed).

## Before you finish

- Update the docs your change makes stale. Use [docs/README.md](docs/README.md) to find where things belong.
- Run `engineering-insights` for anything non-obvious you hit. It writes a dated entry with `file:line` to the
  `INSIGHTS.md` of the module you touched.
- After a multi-agent pipeline run, offer a `workflow-retro`; don't run it unasked.

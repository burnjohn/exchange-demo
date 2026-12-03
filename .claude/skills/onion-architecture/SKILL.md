---
name: onion-architecture
description: "Onion architecture for the Laravel backend: Domain, Application, Infrastructure, Presentation; dependencies point inward; ports live in Domain and are bound in a ServiceProvider; Eloquent and ClickHouse only in Infrastructure; controllers call use cases only; Deptrac enforces it."
when_to_use: "Adding or changing anything under backend/src (a use case, port, repository, ClickHouse store, controller, DTO, ActorResolver, AccessPolicy, MetricRegistry); deciding which layer code belongs in; binding a port in a ServiceProvider; writing or fixing deptrac.yaml; reviewing a diff for layering violations. NOT for Laravel idioms (validation, queues, Eloquent syntax) — that is laravel-best-practices; NOT for ClickHouse SQL or table design — that is clickhouse-best-practices; NOT for permission/leak review — that is security; NOT for Vue structure — that is frontend-architecture."
version: 1.0.0
---

# Onion Architecture: `backend/`

The source of truth for the target is `backend/docs/architecture/overview.md` (the layers inside the backend; how the
three parts fit together is `docs/architecture/target-architecture.md`). This skill turns it into
rules you can apply while writing code. If the two disagree, the architecture document wins; fix this skill.

Applies to `backend/src`. The legacy code (`app/`, `Modules/Statistic/`) has been removed (R8); the table
[Legacy code](#legacy-code-dont-copy) records what it did, to recognise the smell.

Companions: [laravel-best-practices](../laravel-best-practices/SKILL.md) (framework idioms),
[clickhouse-best-practices](../clickhouse-best-practices/SKILL.md) (SQL, schema),
[mysql-table-design](../mysql-table-design/SKILL.md), [phpunit-testing](../phpunit-testing/SKILL.md),
[security](../security/SKILL.md), [mermaid-diagram](../mermaid-diagram/SKILL.md).
Worked examples: [examples.md](examples.md).

## Severity levels

| Level | Meaning | Examples |
|---|---|---|
| **Blocker** | Breaks the dependency rule or leaks exchange-only data | `Domain` imports `Illuminate\*`; controller runs a query; a use case skips `AccessPolicy` |
| **Major** | Logic in the wrong layer, even if imports are legal | a formula in a controller; an SQL fragment in a use case |
| **Minor** | Naming, placement inside a layer | a DTO in `Domain` that is only an HTTP shape |

## The four layers

```
Presentation ─┐
              ├──► Application ──► Domain
Infrastructure┘         ▲             ▲
      └─────────────────┴─────────────┘   (Infrastructure implements Domain ports)
```

Every arrow is a "may use" arrow. Nothing points outward. Domain knows nothing; Application knows Domain;
Infrastructure and Presentation know Application and Domain-through-Application (see rule table).

| Layer | Path | Holds | May depend on | Must not |
|---|---|---|---|---|
| **Domain** | `src/Domain` | Entities (`Company`, `SupplyAccount`, `DemandAccount`), value objects (`Money`, `Period`, `Granularity`), `Metric`, `MetricRegistry`, `ReportDefinition`, `Actor`, `Persona`, `AccessPolicy`, **ports** (interfaces), domain exceptions | PHP standard library only | Use `Illuminate\*`, Eloquent, SQL, HTTP, `config()`, facades, `now()` |
| **Application** | `src/Application` | Use cases (`RunReport`, `ExportReport`, `LinkCompanyAccounts`, `GetCurrentActor`), input/output DTOs | Domain | Know HTTP, Eloquent, ClickHouse, Laravel facades |
| **Infrastructure** | `src/Infrastructure` | Port implementations: `ClickHouseStatisticsStore`, Eloquent repositories, `PersonaSwitcherResolver`, `SessionActorResolver`, CSV/XLSX writers, cache decorators, the ServiceProvider | Domain, Application, framework, drivers | Hold business rules (what may be seen, how a metric is computed) |
| **Presentation** | `src/Presentation/Http` | Controllers, Form Requests, API Resources, middleware, routes | Application, framework | Call Infrastructure, Eloquent or a database; import Domain entities for logic |

Namespace root: the examples use `Exchange\` (`Exchange\Domain\...`). Use whatever `backend/composer.json`
maps to `src/`; keep the four second-level names exactly.

## The dependency rule

1. **Inward only.** A class may reference only its own layer and layers inside it.
2. **The inside defines the contract, the outside implements it.** The domain says "I need a
   `StatisticsStore`"; Infrastructure provides `ClickHouseStatisticsStore`.
3. **Framework is the outside.** `Illuminate\*`, `Tinderbox\ClickhouseBuilder\*`, `ClickHouseDB\*`,
   `Maatwebsite\Excel\*` are allowed in Infrastructure and (framework only) Presentation. Never inward of that.
4. **No layer reaches over another.** Presentation never skips Application to talk to Infrastructure;
   Application never skips a port to talk to a driver.
5. **Data crosses boundaries as DTOs or value objects,** never as Eloquent models, Request objects,
   ClickHouse `Statement`s or arrays shaped by a table.

Check it with Deptrac, not by eye (config unverified, see [Enforcement](#enforcement-deptrac)).

## Ports and adapters

A **port** is an interface in `Domain`, named for what the domain needs, not for the technology:

```php
namespace Exchange\Domain\Reporting;

interface StatisticsStore
{
    public function run(ReportQuery $query): ReportResult;   // query is already scoped by AccessPolicy
}
```

Good port names: `StatisticsStore`, `CompanyRepository`, `ActorResolver`, `ReportExporter`, `Clock`.
Bad: `ClickHouseService`, `EloquentCompanyRepo`, `IBuilder`.

An **adapter** is the Infrastructure class that implements it (`ClickHouseStatisticsStore implements
StatisticsStore`). Rules:

- A port method takes and returns domain types (entities, value objects, `ReportQuery`, `ReportResult`).
- A port never exposes a driver type (`Statement`, `Builder`, `Collection`, `Model`).
- One adapter per technology. The second implementation (a fake for tests, `SessionActorResolver` next to
  `PersonaSwitcherResolver`) proves the port is real.
- Repositories speak the domain: `findById(CompanyId): ?Company`, not `where('id', ...)->first()`.

### Binding in a ServiceProvider

The ServiceProvider is the **composition root**: the one place that knows both sides. Put it in
`src/Infrastructure/Providers/ExchangeServiceProvider.php`, register it in `bootstrap/providers.php`.

```php
final class ExchangeServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(StatisticsStore::class, ClickHouseStatisticsStore::class);
        $this->app->bind(CompanyRepository::class, EloquentCompanyRepository::class);
        $this->app->singleton(MetricRegistry::class, fn () => MetricRegistry::default());

        // The temporary/permanent switch is ONE binding, chosen by config, not by `if` in business code.
        $this->app->bind(ActorResolver::class, fn ($app) => $app['config']['exchange.persona_switcher']
            ? $app->make(PersonaSwitcherResolver::class)
            : $app->make(SessionActorResolver::class));
    }
}
```

Rules for the container:

- Type-hint **interfaces** in use-case constructors. Never `app()`, `resolve()`, `Container::getInstance()` or
  facades in Domain or Application.
- No service locator: a class that receives `Container` or `Application` is wrong.
- `config()` is read **only** in the provider (and Infrastructure). Pass values on as constructor arguments.
- Tests swap a binding (`$this->app->bind(StatisticsStore::class, FakeStatisticsStore::class)`) or build
  the use case by hand with fakes; no Mockery of the container.

## Eloquent and ClickHouse stay in Infrastructure

- **Eloquent models** are persistence details: `src/Infrastructure/Persistence/Models/*`. They do not extend or
  get returned from Domain/Application. The repository maps `Model` to a `Company` entity and back.
- **ClickHouse** (builder, client, SQL, dictionaries, `dictGet`) lives only in `src/Infrastructure/ClickHouse`.
  The store **compiles** domain metrics to SQL; it does not decide which metrics are allowed.
- **No query building outside Infrastructure:** no `DB::`, `Model::query()`, `->where(`, `selectRaw` in Domain,
  Application or Presentation.
- **Table and column names are an Infrastructure secret.** Domain knows `dspSpend`, not `dsp_spend` or
  `platform_statistics.YMD`.
- Schema, views and dictionaries belong to `database/`; Infrastructure depends on them, never creates them.

## Controllers call use cases only

A controller does five things and nothing else:

1. Receive a validated Form Request (shape, types, `in:` allowlists; no business rules).
2. Build an Application input DTO from it.
3. Call **one** use case.
4. Map the output DTO to an API Resource / response.
5. Return it.

Forbidden in a controller: `Model::`, `DB::`, `Gate::` for business decisions, `if ($persona === 'buyer')`,
metric formulas, SQL, calling a repository or an adapter directly, building the `Actor`.

Use cases are single-purpose classes with one public method (`__invoke` or `handle`). One use case = one
transaction boundary = one thing a user can ask for.

## DTOs across boundaries

| Boundary | Carrier | Lives in |
|---|---|---|
| HTTP to Application | `RunReportInput` (named report, dimensions, metrics, period, filters) | `Application/<Context>/` |
| Application to HTTP | `RunReportOutput` (rows, totals, allowed columns) | `Application/<Context>/` |
| Application to Domain | entities, value objects (`Period`, `Money`), `ReportQuery` | `Domain` |
| Domain port to adapter | the same domain types | `Domain` |

Rules: `final readonly class`, constructor-promoted public properties, no behavior beyond validation of
invariants; no Eloquent models, no `Request`, no `JsonResource` inside. Mapping to JSON happens in a Presentation
Resource, never in the DTO (`toArray()` for HTTP shape is a smell).

## Where access policy and metric registry live

- **`MetricRegistry`, `Metric`, `ReportDefinition`: Domain.** A metric is defined once: expression over base
  measures, unit, aggregation, weighting, and visibility class (`public`, `own-side`, `exchange-only`). The
  registry is pure PHP with no SQL. Infrastructure maps base measures to columns and compiles expressions.
- **`Actor`, `Persona`, `AccessPolicy`: Domain.** `AccessPolicy::authorize(Actor, ReportRequest): ReportQuery`
  scopes to the actor's company and removes or rejects metrics the persona may not see. It is pure and
  unit-testable without Laravel.
- **Order inside `RunReport`:** resolve actor, `AccessPolicy` produces the permitted query, **then** the store
  builds SQL. A forbidden metric never reaches the query builder.
- **`ActorResolver`: port in Domain, adapters in Infrastructure/Auth** (`PersonaSwitcherResolver`,
  `SessionActorResolver`). Swapping the switcher for sign-in changes one binding.
- **Laravel Gates/Policies** may exist as a thin Presentation convenience (`can:` middleware for "is signed in
  as exchange"), but they delegate to the domain `AccessPolicy`; they are never a second source of truth
  (CON-05).
- Persona and exchange-only rules (R1-R3, scope from `Actor`, switcher off outside demo) are owned by
  [security](../security/SKILL.md); this skill only says where the code lives.

## Where does this code go?

| Code | Layer | Location |
|---|---|---|
| Formula for margin, net profit, share | Domain | `Domain/Reporting/Metric*` (registry) |
| "Buyer may not see `profit`" | Domain | `Domain/Access/AccessPolicy` |
| Weighted totals, "Other" slice rule | Domain | `Domain/Reporting/ReportResult` |
| `Money`, `Period`, `Granularity` | Domain | `Domain/Shared` |
| Interface for stats, companies, actor, clock | Domain | next to the concept (`Domain/Reporting/StatisticsStore`) |
| Orchestration: resolve actor, authorize, run, export | Application | `Application/Reporting/RunReport` |
| Input/output shapes of a use case | Application | `Application/<Context>` |
| Link a company's two accounts, suggest links | Application (rules in Domain) | `Application/Company/*` |
| SQL, `dictGet`, ClickHouse builder, `FORMAT` | Infrastructure | `Infrastructure/ClickHouse` |
| Eloquent model, migration-facing mapping, repository | Infrastructure | `Infrastructure/Persistence` |
| Read `X-Persona` header / session to build `Actor` | Infrastructure | `Infrastructure/Auth` |
| CSV/XLSX writing (Maatwebsite) | Infrastructure | `Infrastructure/Export` |
| Cache around a store | Infrastructure | decorator class bound in the provider |
| Port to adapter binding, `config('exchange.*')` | Infrastructure | `Infrastructure/Providers` |
| Route, controller, Form Request, API Resource | Presentation | `Presentation/Http` |
| Persona header/cookie middleware (calls `GetCurrentActor`) | Presentation | `Presentation/Http/Middleware` |
| Request shape validation (`in:`, `date`, `array`) | Presentation | Form Request |
| Business validation ("report allows this dimension") | Domain | `ReportDefinition` |
| DB transaction around a use case | Port in Domain, adapter in Infrastructure | `Transactor` |
| Reference data schema, views, seed | not backend | `database/` |

If a row is missing, ask in order: does it need Laravel or a driver (Infrastructure/Presentation)? Does it
orchestrate (Application)? Otherwise it is a rule (Domain).

## Enforcement: Deptrac

> **Unverified until the first `deptrac analyse` run.** Deptrac is not installed and `backend/src` does not exist
> yet, so the config and the CI guard below follow the Deptrac docs but have never been executed. On the first run,
> fix this section to match what the tool actually accepts (config keys, collector syntax, baseline format).

Install: `composer require --dev deptrac/deptrac`. Config reference: <https://deptrac.github.io/deptrac/configuration>,
collectors: <https://deptrac.github.io/deptrac/collectors>, baseline: <https://deptrac.github.io/deptrac/formatters>.
Syntax below follows those pages (top-level `deptrac:` key, `layers`, `ruleset`, `imports`).

`backend/deptrac.yaml` (run from `backend/`; **unverified example**):

```yaml
deptrac:
  paths:
    - ./src
  exclude_files:
    - '#.*Test\.php$#'
  layers:
    # --- our layers ---
    - name: Domain
      collectors:
        - { type: directory, value: src/Domain/.* }
    - name: Application
      collectors:
        - { type: directory, value: src/Application/.* }
    - name: Infrastructure
      collectors:
        - { type: directory, value: src/Infrastructure/.* }
    - name: Presentation
      collectors:
        - { type: directory, value: src/Presentation/.* }
    # --- outside world: named so that depending on it is visible ---
    - name: Framework
      collectors:
        - { type: classLike, value: ^Illuminate\\.* }
        - { type: classLike, value: ^Symfony\\.* }
        - { type: classLike, value: ^Laravel\\.* }
    - name: Drivers
      collectors:
        - { type: classLike, value: ^Tinderbox\\.* }
        - { type: classLike, value: ^ClickHouseDB\\.* }
        - { type: classLike, value: ^Maatwebsite\\.* }
  ruleset:
    Domain: ~                                  # depends on nothing
    Application: [Domain]
    Infrastructure: [Domain, Application, Framework, Drivers]
    Presentation: [Application, Framework]

imports:
  - deptrac.baseline.yaml                      # generated; see below
```

Notes:
- `ruleset` lists what each layer **may** use; anything not listed is a violation. `Domain: ~` means nothing,
  so `use Illuminate\Support\Collection;` in Domain fails the build.
- PHP internal classes (`DateTimeImmutable`, `InvalidArgumentException`) are ignored by default
  (`ignore_uncovered_internal_classes: true`).
- A class under `src/` that matches no layer is uncovered and silently ignored. Keep `src/` limited to the four
  folders so nothing falls outside.
- `deptrac.baseline.yaml` must exist (even empty: `deptrac: { skip_violations: {} }`) or the import fails.

Run: `vendor/bin/deptrac analyse`. Add it next to Pint/PHPStan in the CI stage and to the Makefile (`make arch`).

### Baseline: it only shrinks

The baseline records violations that exist today so CI can be green while new ones fail.

```bash
# regenerate (writes ./deptrac.baseline.yaml with a skip_violations section)
vendor/bin/deptrac analyse --formatter=baseline
```

Workflow:

1. **New code never goes into the baseline.** If `analyse` fails on your change, fix the code.
2. **Fixed a baselined violation?** Regenerate the baseline and commit it in the same PR. The diff must only
   delete lines.
3. **Guard in CI** (unverified until run once): fail if the baseline has more entries than on the target branch.
   Count lines of the file now against the same file on the base branch; a diff of added lines would also fire on a
   rewrite that removes more than it adds.
   ```bash
   BASE="${BASE_BRANCH:-main}"                 # GitHub Actions: ${{ github.base_ref }}
   git fetch --no-tags origin "$BASE"          # shallow clones lack the base ref
   F=backend/deptrac.baseline.yaml
   now=$(wc -l < "$F")
   was=$(git show "origin/$BASE:$F" 2>/dev/null | wc -l)   # 0 if the file is new on this branch
   [ "$now" -le "$was" ] || { echo "Deptrac baseline grew: $was -> $now lines"; exit 1; }
   ```
   Adapt for GitLab CI: set `BASE_BRANCH="$CI_MERGE_REQUEST_TARGET_BRANCH_NAME"` (merge request pipelines only; on
   other pipelines use `$CI_DEFAULT_BRANCH`), keep the `git fetch` line (GitLab clones are shallow by default,
   `GIT_DEPTH`), and run it in the same stage as `deptrac analyse`. Line count is a proxy for entry count: after the
   first real baseline is generated, check that its format makes one violation roughly one line, or count entries instead.
   If the file is new on the branch (first baseline), the guard fails by design; commit the first baseline in a PR that
   skips this step.
4. Never "refresh" the baseline to make a red build green. That is a Blocker in review.
5. The baseline is the backlog; fix opportunistically when touching the file, do not sweep.

## Review checklist

- [ ] Imports in `Domain/` contain no `Illuminate`, `Eloquent`, `DB`, `config`, `now()`; no static calls.
- [ ] Every new dependency of a use case is an interface from Domain.
- [ ] Every new port has a binding in the provider and a fake for tests.
- [ ] No `Model`, `Request`, `Statement`, `Collection` crosses a port or a use case boundary.
- [ ] Controllers: Form Request in, DTO to a single use case, Resource out.
- [ ] `AccessPolicy` runs before the store; scope comes from `Actor`.
- [ ] Metric formulas appear once, in `MetricRegistry`.
- [ ] `deptrac analyse` passes and the baseline did not grow.

## Legacy code: don't copy

The repo started as the original workshop sandbox, which did not follow these rules and has been removed or moved
into the layers. The table is history: where each old file went, and the smell not to bring back.

| Legacy | What it does | Where the ring says it belongs | Don't copy |
|---|---|---|---|
| `app/Http/Controllers/Finance/FinancialReportController.php` | Builds a DTO from the request, calls the service, runs a transformer, returns JSON or an Excel download | Presentation (thin) calling Application `RunReport` / `ExportReport` | Transformer and `Excel::download` inside the controller |
| `Modules/Statistic/Http/Requests/QueryFiltersRequest.php`, `DTO/QueryFiltersDTO.php`, `DTO/FilterDTO.php` | The client sends `columns[]` and `filters[].{field,operator,value}` by raw name | Presentation request + Application `RunReportInput` naming a **report**, not columns | Free-form `field`/`operator` from the client (RPT-01) |
| `Modules/Statistic/Services/StatisticService.php` | Thin pass-through plus cache | Application use case; cache as an Infrastructure decorator | `Cache::` in the service |
| `Modules/Statistic/Repositories/PlatformStatisticRepository.php` | Picks the table, applies filters, hard-coded company ids, calls the builder | Infrastructure store (table choice, SQL) and Domain `ReportDefinition` (business filters) | Business filters and magic ids in a repository |
| `Modules/Statistic/Models/PlatformStatistics*.php` (`$mappedColumns`) | Logical column name to ClickHouse expression: formulas and SQL in one map | Split: formulas to Domain `MetricRegistry`; column mapping to Infrastructure | One map mixing business and SQL |
| `Modules/Statistic/Models/Builder.php` | Subclass of the ClickHouse builder with `Expression`, regex column mapping, `selectConditionalAggregate` | Infrastructure internals of `ClickHouseStatisticsStore` | Raw `Expression` built from request strings (see security skill) |
| `Modules/Statistic/Transformers/StatisticGroupedByDateTransformer.php` | Pivots rows by period, computes totals, averages, percentages | Domain `ReportResult` (weighted totals are rules, RPT-03) | Totals logic in a transformer |
| `app/Exports/FinancialReportExport.php` | Maatwebsite export | Infrastructure/Export behind `ReportExporter` | Export taking un-scoped data |
| `app/Models/*` (`DspCompany`, `SspCompany`, `SettingsDsp`, ...) | Eloquent models for MySQL reference data | Infrastructure/Persistence; map to `Company` + accounts | Returning models to controllers; side-specific duplicate company classes |
| `app/Enums/*`, `app/DTO/AbstractDTO.php` | Enums, DTO base | Enums with rules to Domain; DTO base discouraged (use `readonly` classes) | Reflection/array DTO base class |
| `app/Database/ClickHouseConnection.php` | Connection wrapper | Infrastructure/ClickHouse | `DB::connection('clickhouse')` called from a Builder constructor |
| `app/Providers/AppServiceProvider.php` | Default provider | Composition root pattern: `ExchangeServiceProvider` | Binding by class name only, no ports |
| `routes/web-api.php` | Routes by controller | Presentation routes | Endpoints per raw statistics query |
| (nothing) | No actor, no access policy: `hasPermission()` returns true | Domain `Actor`, `AccessPolicy`, port `ActorResolver` | Any "everything is allowed" default |

How to use this table: when a task touches a legacy file, find the row, write the new code in the ring on
the right, and treat the legacy file as a behavioral reference (and as golden-snapshot input, NFR-01). Which
step happens when is decided by feature specs, not here.

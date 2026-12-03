---
name: laravel-best-practices
description: "Laravel 12 + PHP 8.4 conventions for this repo's backend — strict types, readonly DTOs and enums, FormRequest validation, thin controllers, API Resources, constructor injection, config over env(), Eloquent only in infrastructure, safe query building (no client strings in raw SQL), Pint and Larastan (baseline only shrinks), N+1 and chunking."
when_to_use: "Writing or reviewing any PHP under app/, Modules/ or the future backend/src — a controller, FormRequest, DTO, enum, service, repository, Eloquent model, artisan command, ClickHouse query or config value; adding a validation rule; wiring a dependency; touching phpstan-baseline.neon; or the user asks how Laravel code should look here. NOT for layer boundaries and what belongs in which ring — that is the target architecture doc (docs/architecture/target-architecture.md); NOT for writing tests — that is phpunit-testing."
version: 1.0.0
---

# Laravel 12 + PHP 8.4 — this repo

Stack: Laravel 12, PHP 8.4, Pint, Larastan level 5 with `phpstan-baseline.neon`, MySQL (reference data), ClickHouse (statistics).
The target backend is an onion architecture (`docs/architecture/target-architecture.md`): domain and application code
do not know Laravel. Everything below is about **new code**.

> **Legacy — don't copy.** The old code (`app/`, `Modules/Statistic/`, removed in R8; its query engine now lives in
> `backend/src/Infrastructure/ClickHouse`) was a port of an older project. Where it
> broke a rule below it is marked "legacy — don't copy" with file:line. These are warnings for what you write
> next to it, not a refactor backlog. Do not "fix" legacy files as a side effect of an unrelated change.

Longer before/after code: [examples.md](examples.md). Sources: [references.md](references.md). Product rules (persona, exchange-only): [security](../security/SKILL.md) R1-R3.

## Severity Levels

- **CRITICAL** — security hole or wrong numbers
- **HIGH** — breaks the architecture or hides bugs
- **MEDIUM** — consistency and maintainability

---

## 1. Never put client strings into SQL expressions (CRITICAL)

Values are bound or escaped by the builder. **Identifiers and expressions are not.** A field name, column,
order field or function name from the request is code, not data.

Legacy — don't copy (the real risk in this repo):

- `Modules/Statistic/Models/Builder.php:113-119` — `where('someString', ...)`: when the name is not in
  `mappedColumns`, `new Expression($column)` is used as-is. `Expression` is raw SQL.
- `Builder.php:145-171` (`mapColumn`) — only the alias is sanitised (`:151`). Words that are not in
  `mappedColumns` pass through into the expression unchanged (`:162`).
- `Builder.php:54-68` (`select`) sends every mapped column through `new Expression(...)` (`:181`).
- `QueryFiltersRequest.php:28,38` — `columns` is only `array|required`, `filters.*.field` only `string`. Nothing
  limits them to known names. They flow to `select()` and `where()` above.
- `PlatformStatisticRepository.php:361-363` (`Str::wrap` around unescaped strings) and `:591-597` (`"'$item'"`,
  and an unquoted `$value`) interpolate values into `whereRaw`. A quote in the value ends the string literal.
- `Builder.php:346` — `ALTER TABLE $table DELETE` builds SQL by interpolation (table name is internal today;
  keep it that way).

Rules for new code:

1. **Whitelist, then map.** The client sends a metric/dimension *key*; the server owns a registry
   `key → SQL expression`. Unknown key → HTTP 422 (RPT-01), never "pass through".
2. Validate keys with `Rule::in(array_keys($registry))` or a backed enum (`Rule::enum(...)`), per element:
   `'columns.*' => ['string', Rule::in($allowed)]`.
3. Operators come from an enum or `in:` list, never from `$request->input()` directly.
4. Values go through bindings (`where($col, $op, $value)`, `whereIn`) — never `"... '$value' ..."`. If the
   ClickHouse builder cannot bind it, escape through the driver's API, and add a test with `'` and `\` in the value.
5. `whereRaw` / `selectRaw` / `DB::raw` accept **only literals and registry-owned expressions**.
6. The access policy runs before the query is built, so a forbidden column never reaches SQL (ACC-03).

```php
// Good: the request names a metric, the registry owns the SQL
$expression = $this->metrics->expressionFor(MetricKey::from($key)); // throws on unknown key
```

## 2. `declare(strict_types=1);` in every new PHP file (HIGH)

PHP applies strict mode per file, to calls made *from* that file. Without it `'10'` silently becomes `10`.

Legacy — don't copy: only 2 files in `app/` and `Modules/` declare it (`Builder.php:3`, `ClickHouseBaseModel.php`).
Consequence in `QueryFiltersDTO.php:75`: `$dto->comparison = $params['comparison'] ?? 0;` assigns int `0` to a
`bool` property, which only works through coercion.

Pint does not add it with the default preset. Add `declare_strict_types` to `pint.json` when the team agrees,
and until then add it by hand. Tests also get it (see phpunit-testing).

## 3. Readonly DTOs, value objects, enums (HIGH)

- DTOs and value objects: `final readonly class` (readonly classes need PHP 8.2+; we are on 8.4), constructor
  promotion, no setters. They are built once and never mutated.
- Money, Period, Granularity, MetricKey, Persona: value objects or backed enums, not strings and floats.
- Enums for closed sets, with `from`/`tryFrom` at the boundary. Domain enums have no Laravel imports.
- Property hooks and asymmetric visibility (`public private(set)`) are PHP 8.4 features; use them only where a
  readonly class does not fit. Do not invent hook-heavy models.

Legacy — don't copy: `Modules/Statistic/DTO/QueryFiltersDTO.php` is a 439-line mutable bag with ~40 getters and
setters (`:127-429`), `Carbon::parse(null)` silently means "now" (`:68-71`), and `perPage` has three different
defaults (`:54` 300 000, `:72` 100). `app/DTO/AbstractDTO.php:32-52` fills objects by reflection and setter name;
`:73-91` runs the same private-property loop twice. Prefer a plain readonly class with a named constructor:

```php
final readonly class ReportQuery
{
    /** @param list<MetricKey> $metrics */
    public function __construct(
        public ReportName $report,
        public Period $period,
        public array $metrics,
        public Granularity $granularity = Granularity::Month,
    ) {}
}
```

## 4. Validate in a FormRequest, map once to a DTO (HIGH)

- One FormRequest per endpoint; `authorize()` reflects real access rules, not a blanket `true`.
- Use `$request->validated()` or `$request->safe()`; never `$request->all()` / `input()` for fields you did not validate.
- Constrain every field: type, length, `Rule::in`, `Rule::enum`, array element rules (`columns.*`).
- Conversion to a DTO lives in one place (`toDto()` on the request or a named constructor), not in the controller.
- Persona and company come from the actor, never from a request filter: [security](../security/SKILL.md) R2.

Legacy — don't copy: `QueryFiltersRequest.php:11` `authorize()` returns `true` (the sandbox has no auth; the
target does, ACC-01..06). `:17` declares `rules()` as `static`; the framework's contract is an instance method.
`:30-35` accepts `orderDirection`, `downloadFileFormat`, `dateGroup` as bare `string` where an enum fits.

## 5. Thin controllers (HIGH)

Request in, one use case, Resource out: see [onion-architecture](../onion-architecture/SKILL.md) "Controllers call
use cases only". Legacy — don't copy: `FinancialReportController.php:21-60` repeats DTO → service → transformer
four times and wires `Excel::download` into the controller (`:37`, `:59`).

## 6. API Resources for responses (MEDIUM)

Return `JsonResource` / `ResourceCollection`, not raw models, paginators or arrays. A Resource is the one place
that decides which fields leave the server, which is where persona filtering of the *shape* belongs
(`$this->when(...)`, `whenLoaded`). A Resource is not the control for exchange-only metrics: the query must
never fetch them ([security](../security/SKILL.md) R1).

Legacy — don't copy: `UserController.php:25` returns the paginator of Eloquent models with their relations
as-is; `StatisticController.php:22` returns `response()->json($data)` of a paginator.

## 7. Container and constructor injection (HIGH)

Ports, bindings and "no `new`/facades in domain or application": see
[onion-architecture](../onion-architecture/SKILL.md) "Ports and adapters". Laravel specifics: mark injected members
`private readonly`; facades are fine in infrastructure, presentation glue and artisan commands.

Legacy — don't copy: `Builder.php:46-51` resolves `DB::connection('clickhouse')` in its constructor;
`FinancialReportController.php:17-19` injects a concrete class as a `public` (not `private readonly`) property.

## 8. Config, not `env()` (HIGH)

`env()` only inside `config/*.php`. Elsewhere call `config('clickhouse.timeout_query')`, or the typed
`Config::string()/integer()/boolean()` (they throw on a type mismatch, which Larastan also likes).
After `config:cache` the `.env` file is not loaded and `env()` outside config returns only real environment
variables. In this repo `app/` and `Modules/` are clean (all `env()` calls are in `config/`), keep it so.
Feature flags such as the demo-only persona switcher (ACC-05) are config keys, not `env('APP_ENV') === ...`
checks in code.

## 9. Eloquent models (HIGH)

Eloquent stays in Infrastructure and repositories return domain objects: see
[onion-architecture](../onion-architecture/SKILL.md) "Eloquent and ClickHouse stay in Infrastructure". Laravel
specifics:

- `$fillable` (not `$guarded = []`), `casts()` with enum casts, `@property` docblocks for Larastan.
- `with('x:id,name')` for columns, `preventLazyLoading` outside production (section 13).

## 10. Errors (MEDIUM)

- Domain/application errors are typed exceptions (`UnknownMetric`, `AccessDenied`), mapped to HTTP codes in
  one place (exception handler in `bootstrap/app.php` or render callbacks), not caught in controllers.
- Validation errors are 422 by the framework. Unknown field → 422 (RPT-01). Forbidden metric → 403 or 422 as
  the spec says, never a silently empty column.
- Do not swallow with `catch (\Throwable) {}`. Log with context (`Log::warning('...', ['report' => $name])`),
  never with the SQL containing user values or secrets.
- `JSON_THROW_ON_ERROR` on every `json_decode/json_encode` (as `Builder.php:321` does).

## 11. Pint and Larastan (HIGH)

- Pint: `make lint` fixes, CI runs `vendor/bin/pint --test`. Run it before declaring a task done; do not
  hand-format against it.
- Larastan level 5 over `app` and `Modules` (`phpstan.neon`). New code must be clean **without** touching
  the baseline.
- **The baseline only shrinks.** Never run `--generate-baseline` to make a new error disappear, never add an
  `ignoreErrors` entry or `@phpstan-ignore-line` for new code. If a file leaves the baseline (you fixed its
  errors), delete its entries. Reviewers should reject a diff that grows `phpstan-baseline.neon`.
- Add generics docblocks (`@param list<string>`, `Collection<int, X>`) instead of `mixed`. Target: higher level
  for new directories as the codebase moves.

Legacy — don't copy: `Builder.php:134` carries a `// @phpstan-ignore-line`; the baseline's `Builder.php` entries
(`phpstan-baseline.neon`, 9 entries for that one file) hide a real mismatch between two ClickHouse client classes.

## 12. Artisan commands (MEDIUM)

- Thin: parse input, call a use case/service, print, return `self::SUCCESS` / `self::FAILURE`.
- Constructor or `handle()` injection; no business logic in `handle()`.
- Destructive commands (`--fresh`) must refuse outside local/demo (`app()->environment(...)`) and say so.
- The API routes live in `backend/routes/api-v1.php` under `/api/v1`; change `backend/api/openapi.yaml` with them.

## 13. Performance (MEDIUM)

- **N+1:** `with()` on Eloquent; check with `preventLazyLoading` in non-production.
- **Constrained eager loads:** when you limit columns in `with(['posts' => fn ($q) => $q->select('id', 'user_id', 'title')])`
  or `with('author:id,name')`, keep every key Eloquent matches on: the related model's primary key and the foreign
  key (parent key for `belongsTo`, child foreign key for `hasMany`). A missing key silently returns empty relations.
- **Counts:** `withCount('comments')` (or a constrained alias) instead of loading models to call `->count()`.
- **Large sets:** `chunkById()` when you update or delete rows while iterating (plain `chunk()` pages by offset, so
  positions shift as rows change), `lazy()` for streaming with relations, `lazyById()` for streaming while
  mutating; `cursor()` is one query and hydrates one model at a time but cannot eager load (and some drivers still buffer).
  For ClickHouse use the streaming reader (`Builder::streamGenerator`, `Builder.php:300`), not `get()` + `LIMIT/OFFSET` loops.
- **Indexes:** add them for measured, frequent query patterns, not because a column appears in `WHERE`. Check
  selectivity, write cost, existing indexes (a foreign key may already have one) and the query plan on production-like
  data; confirm the column order of a composite index (for example `['status', 'created_at']` for
  `WHERE status = ? ORDER BY created_at`).
- **Deterministic order:** a query without `ORDER BY` has undefined row order. For pagination add a unique
  tie-breaker (`orderByDesc('created_at')->orderByDesc('id')`), otherwise pages can repeat or skip rows.
- **Races:** `Cache::lock($key, $seconds)->block(...)` for cross-process mutual exclusion (the store must support
  locks; set the lease longer than the callback can run, or a second process enters while the first still works).
  `lockForUpdate()` locks selected rows and only works inside `DB::transaction()`. They solve different problems.
- **Pagination:** a hard cap on `perPage` in validation (`max:`); legacy `QueryFiltersDTO.php:54` defaults to
  300 000.
- **Cache:** the key must contain **every** input that changes the result. Legacy — don't copy:
  `QueryFiltersDTO::getCacheKey()` hashes `toArray()` (`:105-113`), which omits `page`, `perPage`,
  `dateGroup`, `timezone`, `options`, so two different pages can share one cache entry
  (`StatisticService.php:21-31`).
- Streaming a long response: `set_time_limit(0)` (`PlatformStatisticRepository.php:59`) is a smell; prefer a
  queued export.
- NFR-02: any report over 14 months on the seed returns under 2 s (p95). Measure before optimising.

## Quick review checklist

- [ ] No request string reaches `Expression`, `whereRaw`, `selectRaw`, `orderBy` unless whitelisted
- [ ] `declare(strict_types=1);`, `final`, `readonly` where possible
- [ ] FormRequest with element-level rules; actor/company not taken from request
- [ ] Controller, injection and Eloquent placement: see onion-architecture review checklist
- [ ] No `env()` outside `config/`
- [ ] `make lint` and `make stan` green; `phpstan-baseline.neon` did not grow
- [ ] Test added that names the requirement ID (see phpunit-testing)

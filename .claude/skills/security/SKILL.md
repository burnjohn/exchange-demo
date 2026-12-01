---
name: security
description: "Security review and secure coding for the Laravel + ClickHouse backend and Vue SPA, based on OWASP Top 10:2025: injection via ClickHouse query building, mass assignment, validation, policies, CSRF and session for sign-in, secrets. Product rule: exchange-only metrics never reach buyer or seller."
when_to_use: "Reviewing or writing code that handles request input, builds ClickHouse or SQL queries, defines report columns or filters, resolves the Actor or persona, exports data, touches .env or secrets, adds sign-in, sessions or CORS, or adds a dependency; any change to AccessPolicy, MetricRegistry, ActorResolver or the persona switcher. NOT for where code belongs — that is onion-architecture; NOT for Laravel idioms — that is laravel-best-practices; NOT for writing the tests themselves — that is phpunit-testing."
version: 1.0.0
---

# Security: Laravel + ClickHouse + Vue SPA

Guidance for `backend/` (Laravel 12, PHP 8.4, MySQL 8, ClickHouse 24.8) and `frontend/` (Vue 2.7). Quick
checklists: [checklists.md](checklists.md). Unsafe/safe code pairs: [examples.md](examples.md). Verified
sources: [references.md](references.md). Layer rules: [onion-architecture](../onion-architecture/SKILL.md).

The app has synthetic data and runs locally (CON-06), but the workshop teaches habits that carry to the real
product, and the access rules below are a product requirement (CON-04, ACC-02, ACC-03), not an extra.

## Core philosophy: confidence-based review

Trace the data flow before flagging anything. Ask: **can an attacker (or a buyer/seller persona) control this
value, and does it reach a sink (SQL, column list, file path, response body)?**

| Confidence | Criteria | Action |
|---|---|---|
| **HIGH** | Vulnerable pattern and input is request-controlled | Report: file, line, exploit, fix |
| **MEDIUM** | Pattern is vulnerable, source unclear | Note for manual verification |
| **LOW** | Theoretical or best-practice deviation | Do not report unless asked |

Do not flag: tests and fixtures, server-controlled values (`config()`, `env()` read in a provider, constants),
framework-mitigated patterns (`{{ }}` in Blade, Eloquent bindings for **values**, Vue `{{ }}` interpolation).

Golden rule: `->where('status', $request->status)` is bound. `->orderBy($request->sort)`,
`new Expression($request->field)` and `whereRaw("... {$request->x}")` are not.

## Product rules (these outrank generic OWASP items)

### R1. Exchange-only metrics never reach buyer or seller

Profit, net profit, margin %, share %, and **the other side's prices** (seller payout for a buyer, buyer spend
for a seller) are `exchange-only`. They must be absent from **every** buyer/seller output: JSON bodies, API
Resource fields, CSV/XLSX exports, error messages, cached payloads, logs shipped to the client, chart data,
`GET /api/me` capabilities, OpenAPI examples.

- Enforcement point: the domain `AccessPolicy`, **before** the query is built. A forbidden column must never
  reach SQL, not "be selected and then stripped". (A later strip step is defense in depth, not the control.)
- **Derived leaks count.** If a buyer sees `dspSpend` and a total that includes `sspSpend`, or a percentage
  whose denominator is exchange-only, margin is recoverable. Metrics derived from an exchange-only measure
  inherit the strictest visibility.
- Sorting and filtering are also oracles: `orderBy=profit` or `filters[profit] > 0` leaks ordering/threshold
  of a hidden metric. Reject, do not ignore.
- **Exports** use the same policy path as the screen (EXP-01): no separate "export all columns" query.
- **Caches:** the cache key must include the actor scope (persona + company). One shared key across personas is
  a Blocker.
- **Tests:** a feature test per report and per persona that asserts exchange-only keys are absent from the JSON
  and from the export (DEMO-AC-2, NFR-04). Walk the whole response, not just top-level keys.

### R2. Scope comes from the Actor, not from request filters

For buyer and seller the company is `Actor::companyScope()`, set server-side (ACC-02).

- A request that carries `companyId`, `dspId`, `sspId`, `filters[].field = dspCompanyName` etc. as a buyer/seller
  must not widen the scope: ignore or reject it (422/403), never intersect-then-trust.
- The scope condition is added by the policy to **every** query, including drill-downs, comparison periods,
  dictionary lookups and exports. Check subqueries and `UNION`s: each needs the scope.
- Identity is by **id**, never by name (CMP-01). Name-based scoping breaks on rename and can match another
  company that shares a name.
- Avoid per-row authorization loops that forget one path: scope in the query, not after fetch.

### R3. The persona switcher is server-side and demo-only

- The switcher sends a persona/company hint (header or cookie). The **server** turns it into an `Actor` via
  `PersonaSwitcherResolver` and applies the same `AccessPolicy` as for sign-in (ACC-05).
- It must be **disabled outside the demo environment**: the resolver is bound only when
  `config('exchange.persona_switcher')` is true, which is derived from an explicit `APP_ENV=demo` (or a
  dedicated flag) and **defaults to false**. Fail closed: with the switcher off and no session, the actor is
  "unauthenticated" and every report returns 401, never "exchange".
- Never default a missing/invalid persona header to `exchange`. Unknown value means 401/422.
- Hiding columns in Vue is UX, not security. A buyer who edits the request must still get nothing extra.
- Do not trust a client-supplied `X-Persona` in non-demo envs even if the resolver is accidentally bound:
  add a boot-time assertion that the switcher is off when `APP_ENV` is `production`.
- Log persona switches with persona, company and request id (demo only), never with tokens.

## OWASP Top 10:2025 mapped to this stack

| # | Category | Key risk here |
|---|---|---|
| A01 | Broken Access Control | exchange-only metrics to buyer/seller; company scope from a filter; missing policy on an endpoint or export |
| A02 | Security Misconfiguration | `APP_DEBUG=true` outside local; persona switcher on; open CORS with credentials; ClickHouse HTTP port exposed |
| A03 | Software Supply Chain Failures | Composer/npm packages, Docker base images |
| A04 | Cryptographic Failures | weak `APP_KEY` handling, plaintext passwords, secrets in repo |
| A05 | Injection | ClickHouse expression injection through `columns[]`, `filters[].field`, `orderField`; `whereRaw`/`selectRaw` with request data |
| A06 | Insecure Design | free-form query API instead of named reports; no rate limit on export/login |
| A07 | Authentication Failures | future sign-in: session fixation, no login throttling, enumerable errors |
| A08 | Software or Data Integrity Failures | mass assignment; unsigned or unverified CI artifacts; unserialized cache data |
| A09 | Security Logging & Alerting Failures | no audit of persona switches/exports; secrets or row data in logs |
| A10 | Mishandling of Exceptional Conditions | fail-open policy on exception; stack traces and SQL in 500 responses |

## A05. Injection (the main risk in this codebase)

### ClickHouse query building

Legacy `Modules/Statistic/Models/Builder.php` is the reference for what **not** to repeat:

- `where(string $column, ...)`: if `$column` is not a key of `$mappedColumns`, the string becomes
  `new Expression($column)`, i.e. raw SQL. `FilterDTO::$field` comes from `filters.*.field`, validated only as
  `required|string` in `QueryFiltersRequest`. Anything the client sends as a field name that is not mapped is
  injected into the `WHERE` clause. **HIGH** when the input path is `filters[].field`.
- `select()`/`mapColumn()` run a regex over each `columns[]` item and substitute known words, keeping the rest
  verbatim in an `Expression`. `columns` is validated as `array|required` with no per-item rule, and
  `orderField`/`orderDirection` are `string|nullable`. Same class of problem.
- `selectRaw`, `whereRaw`, `selectConditionalAggregate` string-build SQL from expressions; safe only when
  every part is server-defined.

Binding protects **values**, not identifiers or expressions. PDO-style bindings cannot bind column names
(Laravel docs: "you should never allow user input to dictate the column names referenced by your queries,
including order by columns"). The same holds for ClickHouse identifiers.

Rules:

1. **Allowlist, don't sanitize.** A report exposes a closed set of dimension, metric and filter ids from the
   domain (`ReportDefinition` + `MetricRegistry`). Reject unknown ids with 422 (RPT-01). Do not try to strip
   quotes or semicolons.
2. **Map id to SQL server-side.** The client sends `dspCompanyName`; the infrastructure compiler looks it up in
   a fixed map and emits the SQL fragment. The client never sends, and the compiler never concatenates, a
   free-form fragment.
3. **Values are bound** (typed query parameters or the client library's binding), never interpolated. Cast and
   validate first (`integer`, `date_format`, `in:`). For `IN` lists bound arrays; cap their length.
4. **Operators from an enum** (`=`, `!=`, `IN`, ...), never taken from the request as text.
5. **Order by**: allowlisted id + `asc|desc` from an enum.
6. **Limits:** page size max, date range max, `max_execution_time` and `readonly=1`-style ClickHouse settings
   on the user the app connects with. The app's ClickHouse user must be read-only for report queries; writes
   (seed, schema) use a different credential.
7. **No second path.** One compiler builds SQL. A new "quick" endpoint that builds its own `Expression` is a
   Blocker.

### SQL (MySQL) and Eloquent

- Eloquent/Query Builder bind values. `whereRaw`, `selectRaw`, `orderByRaw`, `DB::raw`, `DB::statement` with
  request data in the string are injection; pass bindings (`whereRaw('price > ?', [$x])`).
- Column names from the request go through an allowlist map (`['name' => 'name', 'created' => 'created_at']`).
- `LIKE` values: escape `%` and `_` if the user must not control wildcards.

### XSS, command injection

- Vue: use `{{ }}`; `v-html` only with a sanitized, server-trusted string. Never bind `:href` to
  user-controlled `javascript:` URLs. Company names and endpoint names are user data (renames, imports).
- Blade (only the SPA shell): `{{ }}` not `{!! !!}`.
- Exports: prefix cells that start with `=`, `+`, `-`, `@` (CSV/XLSX formula injection) when values come from
  user-editable names.
- Never `exec`/`shell_exec` with request data.

## A01. Authorization through policies

- **Deny by default.** Every route is behind the actor-resolving middleware; a route without it is a bug.
  Prefer a route group (`Route::middleware([...])->group(...)`) over per-route opt-in.
- **Policy lives in the domain** (`AccessPolicy`); Laravel `Gate`/`Policy` classes are thin adapters that call
  it. Never two rule sets (CON-05). Laravel mechanisms: `Gate::authorize()`, `$this->authorize()`, `can:`
  middleware, policy classes registered by convention (see references).
- **Authorize the resource, not just the route.** Being "a buyer" is not enough; the company must be the
  actor's company (IDOR). Applies to company detail, drill-down and export ids.
- **Fail closed.** If the policy throws, the response is 403/500 without data. A `catch` that returns the
  unfiltered result is a Blocker (A10).
- **Capabilities endpoint** (`GET /api/me`): returns what the actor may do; it must be computed from the same
  policy, not a static list per persona.
- Test both **horizontal** (buyer A requests buyer B) and **vertical** (buyer requests exchange report) access.

## A08. Mass assignment and validation

- Every Eloquent model declares `$fillable` (allowlist). Avoid `$guarded = []` and `Model::unguard()`.
  Consider `Model::preventSilentlyDiscardingAttributes()` in non-production so a dropped field throws.
- Never `Model::create($request->all())` or `->update($request->all())`. Use `$request->validated()` or
  explicit fields, and **never fill** `role`, `persona`, `company_id`, `is_admin`, status or priority from a
  request unless that field is the point of the endpoint and policy allows it.
- **Validation is server-side and strict:** Form Requests (or `$request->validate()`), `in:` lists,
  `array`/`list` with per-item rules (`columns.*`, `filters.*.field`, `filters.*.operator`), `integer|min|max`,
  `date_format`, `Rule::enum`. Prefer rules that list the allowed values over `string`. Use `validated()`/
  `safe()` data only.
- `authorize()` in a Form Request must not just `return true` for an endpoint that needs a policy (the legacy
  `QueryFiltersRequest::authorize()` does; fine for the open sandbox, not for the product).
- Response shaping: API Resources with an explicit field list; never `return $model` or `->toArray()` of an
  entity that may contain hidden fields. `$hidden` on models is a fallback, not the allowlist.

## A07. Sign-in, session and CSRF (future, ACC-06)

Sign-in with three seeded accounts (exchange, buyer, seller) is planned. Today `bootstrap/app.php` mounts
`web-api` as stateless JSON with no CSRF and no authentication (workshop). When sign-in arrives:

- **First-party SPA: cookie session via Sanctum SPA auth**, not tokens in `localStorage`. Needs same top-level
  domain, `statefulApi()`, `supports_credentials`, `withCredentials`/`withXSRFToken` on the HTTP client,
  `GET /sanctum/csrf-cookie` before login (see references).
- **CSRF:** state-changing routes (`POST/PUT/PATCH/DELETE`) need `ValidateCsrfToken` (in the `web` group). In an
  SPA the `XSRF-TOKEN` cookie is echoed in `X-XSRF-TOKEN`. Do not exclude routes from CSRF to "make the SPA
  work". The `POST` report endpoints (`/web-api/.../financial-report`) are state-free reads but still need
  CSRF once they carry a cookie session, or must use a `GET`/non-cookie scheme deliberately.
- **Session:** regenerate the id on login, invalidate on logout, `SESSION_SECURE_COOKIE=true`,
  `SESSION_SAME_SITE=lax` (or `strict`), `http_only` on, short idle lifetime, `SESSION_DRIVER=database|redis`
  in a real environment (the sandbox uses `file`).
- **Passwords:** `Hash::make` (bcrypt/argon2 via config), never `md5/sha1`; seeded demo accounts have distinct
  non-default passwords from `.env`, never committed.
- **Login:** `RateLimiter`/`throttle` on the login route; one generic error for unknown user and bad password.
- **CORS:** explicit origin list with credentials; never `*` with `supports_credentials`.
- The switcher and sign-in are **mutually exclusive by binding**; do not run both resolvers at once.

## A02 / A04. Configuration and secrets

- `.env` is never committed; `.env.example` holds placeholders only. The repo's `.env.example` ships workshop
  credentials (`workshop` / `secret`): acceptable for a local sandbox only, never for any shared host. Check
  `git ls-files | grep -E '^\.env$'` before commit.
- `APP_DEBUG=false` and `APP_ENV=production` outside local/demo; debug pages leak env and SQL.
- Read secrets via `config()` backed by `env()` **only inside `config/*.php`**; `env()` elsewhere returns
  `null` once config is cached.
- `APP_KEY`: generated per environment (`php artisan key:generate`), never shared, never in an image layer.
- Database users: MySQL app user with schema-scoped rights; ClickHouse app user **read-only** for reports.
  Do not expose `3306`, `8123`/`9000` beyond localhost. Docker ports bind to `127.0.0.1` if the host is shared.
- Frontend: `VITE_*` variables are **public in the bundle**. No secrets there.
- Secret patterns to grep before commit: `AKIA[0-9A-Z]{16}`, `-----BEGIN .* PRIVATE KEY-----`,
  `gh[ps]_[A-Za-z0-9]{36,}`, `(secret|password|token|key)\s*[:=]\s*['"][^'"]{8,}`.

## A03. Supply chain

`composer audit` and `npm audit` in CI; commit `composer.lock` and `package-lock.json`; pin base images by tag;
review new packages (maintainer, activity, what they touch: network, fs, env). Packages that build SQL
(`the-tinderbox/clickhouse-builder`) deserve a look at how they treat identifiers before relying on them.

## A09 / A10. Logging and failure

- Log: login success/failure, persona switches (demo), exports (actor, report, row count), 403s, 5xx.
- Never log: passwords, session ids, `Authorization`, full request bodies, result rows of a buyer/seller.
- Production error responses are generic JSON (`shouldRenderJsonWhen` is set for `web-api/*`); no SQL, no
  stack, no ClickHouse error text to the client. Map `ClickHouseException` to a generic 500/422.
- Exceptions inside policy/resolver code deny, never allow.

## Review process

1. Classify the change: input handling, query building, access, auth/session, export, config, dependency.
2. Load only the matching sections above and the relevant checklist.
3. Trace the source to the sink; check upstream controls (Form Request, policy, allowlist).
4. Check the product rules R1-R3 for any change touching reports, exports or actors.
5. Report HIGH confidence with file:line, exploit, fix; list MEDIUM as items to verify.

## Severity

| Severity | Criteria | Examples here |
|---|---|---|
| **CRITICAL** | Direct exploit or exchange-only data to a non-exchange persona | field name from `filters[]` reaches `Expression`; buyer response contains `profit`; switcher active in production |
| **HIGH** | Exploitable with conditions | company id taken from a request filter; cache key shared across personas; `$guarded = []` on a model fed by `$request->all()` |
| **MEDIUM** | Limited impact | no rate limit on export; verbose errors; missing per-item validation |
| **LOW** | Defense in depth | no audit log of exports; missing `preventSilentlyDiscardingAttributes` |

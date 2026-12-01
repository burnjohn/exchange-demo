# Security Checklists

Quick self-review lists. Rules and reasoning: [SKILL.md](SKILL.md).

## Pre-commit

- [ ] No secrets in code, config or fixtures; `.env` not staged (`git status` shows no `.env`)
- [ ] `env()` is called only in `config/*.php`
- [ ] Request data is validated server-side with allowlists, and only `validated()` data is used
- [ ] No `whereRaw`/`selectRaw`/`orderByRaw`/`DB::raw`/`new Expression(...)` fed by request data
- [ ] No `$request->all()` into `create`/`update`/`fill`
- [ ] Errors do not leak SQL, stack traces or ClickHouse messages
- [ ] Logs contain no passwords, session ids, `Authorization` or result rows
- [ ] No `v-html` / `{!! !!}` on user-controlled data

## New report or endpoint

Access and scope
- [ ] Behind the actor-resolving middleware (no public route by accident)
- [ ] Report named in `ReportDefinition`; personas allowed are listed
- [ ] `AccessPolicy` runs **before** the query is built
- [ ] Company scope from `Actor`; any `companyId`/`dspId`/`sspId` in the request is rejected or ignored for buyer/seller
- [ ] Resource ids (company, account) checked against the actor (no IDOR)
- [ ] Cache key includes persona and company scope

Exchange-only rule
- [ ] Every metric returned has a visibility class in `MetricRegistry`
- [ ] Derived metrics inherit the strictest visibility of their inputs
- [ ] `orderBy` and filters on an exchange-only metric are rejected for buyer/seller
- [ ] Totals, averages and "Other" slices contain no exchange-only data for buyer/seller
- [ ] Export goes through the same policy path as the screen
- [ ] Feature test per persona asserts exchange-only keys are absent from JSON **and** export

Input
- [ ] Dimension, metric, filter, operator, order and granularity are allowlisted ids/enums
- [ ] Values are typed, bounded (`max`, date range, list length) and bound as parameters
- [ ] Page size capped

Output
- [ ] API Resource with an explicit field list; no `return $model`
- [ ] No internal ids or technical fields the persona does not need

## ClickHouse query building

- [ ] One compiler builds SQL; no second path building `Expression`s
- [ ] Client never sends SQL fragments; server maps id to fragment
- [ ] Identifiers come from a fixed map, values from bindings
- [ ] The app's ClickHouse user for reports is read-only; per-query limits set (execution time, rows)
- [ ] Dictionary names and table names are constants, not request data
- [ ] Unknown field returns 422 (not silently passed through)

## Persona switcher and sign-in

- [ ] Switcher resolver bound only when the demo flag is on; default false
- [ ] Missing/invalid persona or company means 401/422, never exchange
- [ ] `APP_ENV=production` with the switcher on fails at boot
- [ ] Same `AccessPolicy` for switcher and session actors
- [ ] UI hiding is cosmetic; a hand-edited request still gets nothing extra
- [ ] Sign-in: CSRF on state-changing routes, session regenerated on login, secure/same-site cookies, login throttled, generic login error, CORS origin list explicit

## Eloquent model

- [ ] `$fillable` allowlist; no `$guarded = []`
- [ ] Sensitive fields (role, company id, status, priority) not fillable from public endpoints
- [ ] `$hidden` for password and tokens as a fallback
- [ ] Passwords use `Hash::make` (cast `hashed`)

## Export (CSV/XLSX)

- [ ] Same rows and columns as the screen for this actor (EXP-01)
- [ ] Rate-limited; row cap or streaming with a limit
- [ ] Cells starting with `=`, `+`, `-`, `@` neutralized when values are user-editable
- [ ] File name is server-generated, not from the request
- [ ] Audit log entry: actor, report, row count

## New dependency

- [ ] Needed? Could framework or an existing package do it?
- [ ] Maintained, recent release, sensible maintainers
- [ ] `composer audit` / `npm audit` clean
- [ ] What it can reach (network, filesystem, env, SQL building)
- [ ] Lockfile updated and committed

## Release

- [ ] `APP_DEBUG=false`, `APP_ENV` set correctly, switcher off
- [ ] No default credentials (`workshop`/`secret`) in the target environment
- [ ] DB and ClickHouse ports not exposed beyond what is needed
- [ ] `composer audit`, `npm audit`, PHPStan, Deptrac, tests green
- [ ] Persona leak tests green for every report

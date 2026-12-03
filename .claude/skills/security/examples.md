# Security Examples

Unsafe / safe pairs for [SKILL.md](SKILL.md). The unsafe ones are modeled on the legacy sandbox code.

---

## 1. Field name from the client reaches a raw expression

### Unsafe (shape of the removed `Modules/Statistic/Models/Builder.php::where`)

```php
// rules(): 'filters.*.field' => ['required', 'string']
foreach ($dto->getFilters() as $filter) {
    $query->where($filter->getField(), $filter->getOperator(), $filter->getValue());
}

// Builder::where(): an unmapped string becomes raw SQL
$mappedColumn = ! empty($this->mappedColumns[$column])
    ? new Expression($this->mapColumn($column, false))
    : new Expression($column);          // <- attacker-controlled
```

Request: `filters: [{ "field": "1=1 OR dictGetString('sa_ssp','company_name',toUInt64(sspId))", "operator": "=", "value": "x" }]`.
The value is escaped; the **field** is not. The same applies to `columns[]` and `orderField`.

### Safe

```php
// Domain/Reporting/ReportDefinition.php: closed sets
public function filterFor(string $id): FilterDefinition
{
    return $this->filters[$id] ?? throw UnknownField::named($id);     // -> 422
}

// Presentation: Form Request rules
'filters' => ['array', 'max:20'],
'filters.*.field' => ['required', Rule::in($definition->filterIds())],     // or validate in the domain
'filters.*.operator' => ['required', Rule::enum(FilterOperator::class)],
'orderField' => ['nullable', Rule::in($definition->orderableIds())],
'orderDirection' => ['nullable', Rule::in(['asc', 'desc'])],

// Infrastructure: id -> SQL from a fixed map; values bound
$sql = $this->columnMap[$filter->id()];            // constant fragment owned by the compiler
$bindings[] = $filter->value();                    // typed, never concatenated
```

---

## 2. Scope from the request instead of the Actor

### Unsafe

```php
$companyId = $request->input('companyId');                 // a buyer sends someone else's id
$query->where('dspId', $companyId);
```

### Safe

```php
// AccessPolicy (Domain): the company scope is a property of the Actor
$query = ReportQuery::from($request)->scopedTo($actor->companyScope());

// request filters that name a company are rejected for non-exchange personas
if ($actor->persona() !== Persona::Exchange && $request->filtersOnCompany()) {
    throw ScopeOverrideAttempt::by($actor);                // 403
}
```

Test:

```php
public function test_buyer_cannot_read_other_company_via_filter(): void
{
    $this->actingAsBuyer(companyId: 1);

    $this->postJson('/api/v1/reports/by-company', ['filters' => [['field' => 'dspId', 'operator' => '=', 'value' => 2]]])
        ->assertStatus(403);
}
```

---

## 3. Exchange-only metric to a buyer

### Unsafe

```php
$rows = $store->run($request);                              // selects profit, margin
if ($actor->persona() === Persona::Buyer) {
    foreach ($rows as &$row) { unset($row['profit']); }     // stripped after the fact; the export path forgot
}
```

Failure modes: the export, the totals row, `orderBy=profit`, and the cache all still carry or reveal it.

### Safe

```php
// Policy decides first; the store only sees permitted metrics
$query = $policy->authorize($actor, $request);              // throws MetricNotAllowed for 'profit' as buyer
$result = $store->run($query);
```

Persona leak test (runs for every report, JSON and export):

```php
public static function personas(): array
{
    return [['buyer'], ['seller']];
}

#[DataProvider('personas')]
public function test_no_exchange_only_key_in_response(string $persona): void
{
    $this->actingAsPersona($persona, companyId: 1);

    $json = $this->getJson('/api/v1/reports/financial')->assertOk()->json();

    foreach (['profit', 'netProfit', 'margin', 'share', 'sspSpend'] as $forbidden) {
        $this->assertArrayNotHasKey($forbidden, $this->flattenKeys($json), "$persona sees $forbidden");
    }
}
```

`flattenKeys` walks the whole structure, including per-period pivot keys like `2026-05__profit`; match by
suffix too.

---

## 4. Persona switcher must be server-side and demo-only

### Unsafe

```php
// "Hide the profit column if persona === buyer" in Vue only; API returns everything
// and/or:
$persona = $request->header('X-Persona', 'exchange');       // defaults to full access
```

### Safe

```php
// ExchangeServiceProvider
$this->app->bind(ActorResolver::class, function ($app) {
    return config('exchange.persona_switcher')              // false unless APP_ENV=demo
        ? $app->make(PersonaSwitcherResolver::class)
        : $app->make(SessionActorResolver::class);
});

// boot(): fail closed
if (config('exchange.persona_switcher') && $this->app->isProduction()) {
    throw new LogicException('Persona switcher must be disabled in production.');
}

// config/exchange.php
'persona_switcher' => env('APP_ENV') === 'demo',
```

Test: with the flag off, a request carrying `X-Demo-Persona: exchange` and no session returns 401.

---

## 5. Mass assignment

### Unsafe

```php
User::create($request->all());       // request carries role=exchange, company_id=...
// or Model with: protected $guarded = [];
```

### Safe

```php
final class User extends Authenticatable
{
    protected $fillable = ['name', 'email'];
    protected function casts(): array { return ['password' => 'hashed']; }
}

$user->update($request->validated());     // validated() contains only the rules' keys
```

In `AppServiceProvider::boot()` for non-production: `Model::preventSilentlyDiscardingAttributes(! $this->app->isProduction());`

---

## 6. Raw SQL with a value, and with a column name

```php
// Unsafe
DB::table('companies')->whereRaw("name = '{$request->name}'")->get();
DB::table('companies')->orderBy($request->input('sort'))->get();

// Safe
DB::table('companies')->whereRaw('name = ?', [$request->input('name')])->get();
$sort = ['name' => 'name', 'created' => 'created_at'][$request->input('sort')] ?? 'name';
DB::table('companies')->orderBy($sort)->get();
```

---

## 7. Cache key without scope

```php
// Unsafe: buyer 2 gets buyer 1's cached report
Cache::remember(md5(json_encode($request->all())), 300, fn () => $store->run($query));

// Safe: key built from the *authorized query*, which already carries persona + company scope
Cache::remember($query->cacheKey(), 300, fn () => $store->run($query));
```

`ReportQuery::cacheKey()` hashes report id, permitted metrics, dimensions, period, filters and the actor scope.

---

## 8. Fail-open policy

```php
// Unsafe
try { $query = $policy->authorize($actor, $request); }
catch (\Throwable) { $query = ReportQuery::from($request); }   // falls back to unscoped

// Safe: let it deny
$query = $policy->authorize($actor, $request);                  // exception -> handler -> 403/500, no data
```

---

## 9. CSV formula injection in an export

```php
private function cell(mixed $v): mixed
{
    return is_string($v) && $v !== '' && str_contains('=+-@', $v[0]) ? "'".$v : $v;
}
```

Applies to company names and other user-editable strings (renames are part of the seed).

---

## 10. Sanctum SPA setup (when sign-in arrives)

```php
// bootstrap/app.php
->withMiddleware(function (Middleware $middleware): void {
    $middleware->statefulApi();
})
```

```js
// frontend/src/api/http.js
axios.defaults.withCredentials = true;
axios.defaults.withXSRFToken = true;
await axios.get('/sanctum/csrf-cookie');   // before POST /login
```

Plus `config/cors.php` with `supports_credentials => true` and an explicit `allowed_origins`, and
`config/sanctum.php` `stateful` limited to the SPA host. Routes: `->middleware('auth:sanctum')`.

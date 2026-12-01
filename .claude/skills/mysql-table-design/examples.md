# MySQL examples (exchange workshop)

## Target tables (Laravel 12)

```php
Schema::create('companies', function (Blueprint $table) {
    $table->id();
    $table->string('name');                     // display data only
    $table->string('country', 3)->nullable();   // ISO 3166-1 alpha-3
    $table->timestamps();                       // updated_at feeds dictionary invalidate_query
    $table->index('name');                      // lookups and suggestions, not an identity
});

Schema::create('supply_accounts', function (Blueprint $table) {
    $table->id();
    $table->foreignId('company_id')->constrained()->restrictOnDelete();
    $table->foreignId('account_manager_id')->nullable()->constrained('users')->nullOnDelete();
    $table->foreignId('manager_id')->nullable()->constrained('users')->nullOnDelete();
    $table->string('status');                   // App\Enums\CompanyStatus, validated in PHP
    $table->string('potential')->nullable();    // high | medium | low
    $table->dateTime('integration_date')->nullable();
    $table->dateTime('date_lost')->nullable();
    $table->timestamps();
});

Schema::create('supply_endpoints', function (Blueprint $table) {
    $table->id();                               // this id is "sspId" in ClickHouse statistics: never reuse
    $table->foreignId('supply_account_id')->constrained()->restrictOnDelete();
    $table->string('statname');
    $table->string('region');
    $table->boolean('vast')->default(false);
    $table->boolean('prebid')->default(false);
    $table->timestamps();
    $table->unique(['supply_account_id', 'statname']);
});
```

`demand_accounts` and `demand_endpoints` mirror these (plus `revenue_share` as `unsignedTinyInteger` on the account or
endpoint, as today).

## Optional CHECK on a vocabulary (MySQL 8.0.16+)

```php
DB::statement("ALTER TABLE supply_accounts ADD CONSTRAINT supply_accounts_status_check
               CHECK (status IN ('active','passive','lost','unactivated'))");
```

## Changing a column in Laravel 11/12

```php
Schema::table('companies', function (Blueprint $table) {
    // restate every modifier you want to keep; omitted ones are dropped
    $table->string('name', 191)->nullable(false)->change();
});
```

## Matching ClickHouse dictionary

```sql
CREATE DICTIONARY IF NOT EXISTS sa_company
(
    id      UInt64,
    name    String DEFAULT 'Unknown',
    country String DEFAULT ''
)
PRIMARY KEY id
SOURCE(MYSQL(host '{{host}}' port {{port}} user '{{user}}' password '{{password}}'
             db '{{database}}' table 'companies'
             invalidate_query 'SELECT max(updated_at) FROM companies'))
LIFETIME(MIN {{lifetime_min}} MAX {{lifetime_max}})
LAYOUT(FLAT());
```

Column names in the dictionary equal the MySQL columns. `invalidate_query` works because `timestamps()` keeps
`updated_at` current. A bulk `DB::table('companies')->update([...])` does not: set `updated_at` yourself.

## Read-only checks against the local stack

```bash
mysql -h 127.0.0.1 -P 33306 -u workshop -psecret workshop -e "
  SELECT TABLE_NAME, ENGINE, TABLE_COLLATION FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE();
  SHOW CREATE TABLE ssp_companies\G"
```

```sql
-- companies present on both sides today, matched by name (suggestion only, never a link)
SELECT s.name FROM ssp_companies s JOIN dsp_companies d ON d.name = s.name;
```

## Seed test sketch (database/tests)

```php
public function test_renamed_company_keeps_history(): void
{
    $company = Company::factory()->create(['name' => 'Old Name']);
    $this->insertStatistics([['dspId' => $endpoint->id, 'dspSpend' => 100]]);

    $company->update(['name' => 'New Name']);        // touches updated_at
    $this->reloadDictionaries();

    $rows = $this->report(groupBy: 'company');
    $this->assertSame('New Name', $rows[0]['company']);
    $this->assertEquals(100, $rows[0]['dspSpend']);
}
```

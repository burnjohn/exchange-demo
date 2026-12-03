<?php

namespace Database\Tests;

use Exchange\Infrastructure\ClickHouse\ClickHouseConnection;
use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SettingsDsp;
use Exchange\Infrastructure\Persistence\Models\SettingsSsp;
use Exchange\Infrastructure\Persistence\Models\SspCompany;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Exchange\Infrastructure\ClickHouse\ClickHouseSchemaService;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\TestCase;

/**
 * The database part on its own: the MySQL migrations in database/mysql, the ClickHouse SQL in database/clickhouse
 * and the factories in database/seed produce a schema where the materialized views fill and the dictionaries
 * resolve endpoints to companies.
 */
class SchemaTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;

    private const array VIEWS = [
        'endpoints_hourly_statistics',
        'monthly_platform_statistics',
        'platform_statistics_profit_history',
        'yearly_platform_statistics',
    ];

    private const array DICTIONARIES = [
        'sa_ssp', 'sa_dsp', 'sa_company', 'sa_ssp_account', 'sa_dsp_account', 'sa_exchange_users', 'sa_swym_deals',
        'sa_ssp_working_account_managers', 'sa_dsp_working_account_managers',
        'sa_ssp_working_sales_managers', 'sa_dsp_working_sales_managers',
    ];

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpClickHouse();
    }

    public function test_mysql_reference_tables_are_migrated(): void
    {
        foreach (['users', 'ssp_companies', 'dsp_companies', 'ssp_settings', 'dsp_settings'] as $table) {
            $this->assertTrue(DB::getSchemaBuilder()->hasTable($table), "MySQL table $table is missing");
        }
    }

    public function test_company_identity_tables_are_migrated(): void
    {
        $schema = DB::getSchemaBuilder();

        foreach (['companies', 'company_links'] as $table) {
            $this->assertTrue($schema->hasTable($table), "MySQL table $table is missing");
        }
        foreach (['ssp_companies', 'dsp_companies'] as $accounts) {
            $this->assertTrue($schema->hasColumn($accounts, 'company_id'), "$accounts.company_id is missing");
        }
        foreach (['company_id', 'supply_account_id', 'demand_account_id', 'linked_by', 'linked_at'] as $column) {
            $this->assertTrue($schema->hasColumn('company_links', $column), "company_links.$column is missing");
        }
    }

    public function test_all_clickhouse_dictionaries_and_views_exist(): void
    {
        $names = array_column($this->query('SELECT name FROM system.tables WHERE database = currentDatabase()'), 'name');

        foreach ([...self::VIEWS, ...self::DICTIONARIES, 'platform_statistics'] as $name) {
            $this->assertContains($name, $names, "ClickHouse object $name is missing");
        }
    }

    public function test_materialized_views_are_populated_from_the_raw_table(): void
    {
        $ssp = SettingsSsp::factory()->forCompany(SspCompany::factory()->create())->create();
        $dsp = SettingsDsp::factory()->forCompany(DspCompany::factory()->create())->create();

        $this->insertStatistics([
            ['YMD' => '2026-01-15', 'sspId' => $ssp->id, 'dspId' => $dsp->id, 'dspSpend' => 100, 'sspSpend' => 70],
        ]);

        foreach (self::VIEWS as $view) {
            $count = (int) ($this->query("SELECT count() AS c FROM {$view}")[0]['c'] ?? 0);
            $this->assertGreaterThan(0, $count, "$view stayed empty after an insert into platform_statistics");
        }
    }

    public function test_dictionaries_resolve_endpoints_to_companies(): void
    {
        $company = SspCompany::factory()->create(['name' => 'Schema Test Media']);
        $ssp = SettingsSsp::factory()->forCompany($company)->create();

        $this->app->make(ClickHouseSchemaService::class)->reloadDictionaries();

        $row = $this->query("SELECT dictGetString('sa_ssp_account', 'name', dictGetUInt64('sa_ssp', 'account_id', toUInt64({$ssp->id}))) AS company")[0];

        $this->assertSame('Schema Test Media', $row['company']);
    }

    public function test_company_dictionaries_are_keyed_by_id_and_a_rename_changes_only_the_label(): void
    {
        $company = DB::table('companies')->insertGetId(['name' => 'Before Rename', 'created_at' => now(), 'updated_at' => now()]);
        $account = SspCompany::factory()->create(['name' => 'Account Name Stays']);
        DB::table('ssp_companies')->where('id', $account->id)->update(['company_id' => $company]);
        $schema = $this->app->make(ClickHouseSchemaService::class);

        $schema->reloadDictionaries();
        $this->assertSame('Before Rename', $this->query("SELECT dictGetString('sa_company', 'name', toUInt64($company)) AS v")[0]['v']);
        $this->assertSame((string) $company, (string) $this->query("SELECT dictGetUInt64('sa_ssp_account', 'company_id', toUInt64({$account->id})) AS v")[0]['v']);

        DB::table('companies')->where('id', $company)->update(['name' => 'After Rename']);
        $schema->reloadDictionaries();

        $this->assertSame('After Rename', $this->query("SELECT dictGetString('sa_company', 'name', toUInt64($company)) AS v")[0]['v']);
        $this->assertSame((string) $company, (string) $this->query("SELECT dictGetUInt64('sa_ssp_account', 'company_id', toUInt64({$account->id})) AS v")[0]['v']);
        $this->assertSame('Account Name Stays', $this->query("SELECT dictGetString('sa_ssp_account', 'name', toUInt64({$account->id})) AS v")[0]['v']);
    }

    public function test_endpoint_attributes_resolve_through_the_account_id_and_survive_an_account_rename(): void
    {
        $account = SspCompany::factory()->create(['name' => 'Before Account Rename', 'status' => 'active']);
        $ssp = SettingsSsp::factory()->forCompany($account)->create();
        $schema = $this->app->make(ClickHouseSchemaService::class);
        $status = "SELECT dictGetString('sa_ssp_account', 'status', toUInt64(dictGetUInt64('sa_ssp', 'account_id', toUInt64({$ssp->id})))) AS v";

        $schema->reloadDictionaries();
        $this->assertSame((string) $account->id, (string) $this->query("SELECT dictGetUInt64('sa_ssp', 'account_id', toUInt64({$ssp->id})) AS v")[0]['v']);
        $this->assertSame('active', $this->query($status)[0]['v']);

        DB::table('ssp_companies')->where('id', $account->id)->update(['name' => 'After Account Rename']);
        $schema->reloadDictionaries();

        $this->assertSame('active', $this->query($status)[0]['v']);
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function query(string $sql): array
    {
        /** @var ClickHouseConnection $connection */
        $connection = DB::connection('clickhouse');

        return $connection->getClient()->select($sql)->rows();
    }
}

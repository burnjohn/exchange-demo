<?php

namespace Tests\Feature\Company;

use Exchange\Domain\Access\Persona;
use Exchange\Domain\Reporting\ReportCatalog;
use Exchange\Domain\Reporting\Reports\ByCompany;
use Exchange\Infrastructure\ClickHouse\ClickHouseSchemaService;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\Feature\Access\Concerns\SeedsMarket;
use Tests\TestCase;

/**
 * RD AC-8, AC-16, AC-31: the by-company definition (one name set, dimensions, metrics, filters, date groups,
 * personas) and what a row looks like under it.
 */
class ByCompanyDefinitionTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;
    use SeedsMarket;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpClickHouse();
        $this->seedMarket();
        foreach (['ssp_companies' => [$this->sky, $this->moon], 'dsp_companies' => [$this->apex, $this->beta]] as $table => $accounts) {
            foreach ($accounts as $account) {
                $id = DB::table('companies')->insertGetId(['name' => $account->name, 'created_at' => now(), 'updated_at' => now()]);
                DB::table($table)->where('id', $account->id)->update(['company_id' => $id]);
            }
        }
        $this->app->make(ClickHouseSchemaService::class)->reloadDictionaries();
    }

    public function test_the_definition_has_the_final_names(): void
    {
        $definition = (new ReportCatalog)->get(ByCompany::NAME);

        $this->assertSame(
            ['dateMonth', 'dateWeek', 'date', 'companyId', 'companyName', 'companySides', 'side', 'endpointId', 'endpointSide', 'endpointRegion', 'endpointProtocol', 'counterpartCompanyId', 'counterpartCompanyName'],
            array_keys($definition->dimensions),
        );
        $this->assertSame(['sspSpend', 'dspSpend', 'profit', 'netProfit', 'netProfitDeduction', 'margin', 'netBoughtSold', 'impressions', 'ecpmDsp', 'ecpmSsp'], $definition->metrics);
        $this->assertSame(['netProfit', 'accountManagerId', 'companyId', 'side'], array_keys($definition->filters));
        $this->assertSame([null, 'day', 'week', 'month'], $definition->dateGroups);
        $this->assertSame([Persona::Exchange, Persona::Buyer, Persona::Seller], $definition->personas);
    }

    public function test_a_company_row_carries_its_dimensions_then_the_requested_metrics(): void
    {
        $rows = $this->rowsOf(['dimensions' => ['companyId', 'companyName', 'companySides'], 'metrics' => ['sspSpend', 'dspSpend', 'netBoughtSold', 'netProfit']]);

        $apex = array_column($rows, null, 'companyName')['Apex Demand'];
        $this->assertSame(['companyId', 'companyName', 'companySides', 'sspSpend', 'dspSpend', 'netBoughtSold', 'netProfit'], array_keys($apex));
        $this->assertSame('buyer', $apex['companySides']);
        $this->assertNull($apex['sspSpend']);
        $this->assertEquals(100, $apex['dspSpend']);
        $this->assertEquals(100, $apex['netBoughtSold']);
    }

    public function test_the_default_order_is_net_profit_descending(): void
    {
        $rows = $this->rowsOf(['dimensions' => ['companyName'], 'metrics' => ['netProfit']]);

        $profits = array_column($rows, 'netProfit');
        $sorted = $profits;
        rsort($sorted);
        $this->assertSame($sorted, $profits);
        $this->assertCount(4, $rows);
    }

    public function test_every_name_of_the_first_version_is_refused(): void
    {
        foreach ([['dimensions' => ['sides']], ['metrics' => ['sold']], ['metrics' => ['bought']]] as $override) {
            $this->postJson('/api/v1/reports/by-company', [...$this->payload(), ...$override], $this->asExchange())->assertUnprocessable();
        }
    }

    public function test_the_week_date_group_and_dimension_are_accepted(): void
    {
        $this->postJson('/api/v1/reports/by-company', [...$this->payload(), 'dimensions' => ['dateWeek'], 'metrics' => ['netProfit'], 'dateGroup' => 'week'], $this->asExchange())->assertOk();
        $this->postJson('/api/v1/reports/by-company', [...$this->payload(), 'dateGroup' => 'year'], $this->asExchange())->assertUnprocessable();
    }

    /**
     * @param  array<string, mixed>  $override
     * @return list<array<string, mixed>>
     */
    private function rowsOf(array $override): array
    {
        return $this->postJson('/api/v1/reports/by-company', [...$this->payload(), ...$override], $this->asExchange())->assertOk()->json('data');
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(): array
    {
        return ['dateFrom' => '2026-01-01', 'dateTo' => '2026-01-31', 'dimensions' => ['companyId'], 'metrics' => ['netProfit']];
    }
}

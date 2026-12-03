<?php

namespace Tests\Feature\Company;

use Exchange\Infrastructure\ClickHouse\ClickHouseSchemaService;
use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SettingsDsp;
use Exchange\Infrastructure\Persistence\Models\SettingsSsp;
use Exchange\Infrastructure\Persistence\Models\SspCompany;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\Feature\Access\Concerns\SeedsMarket;
use Tests\TestCase;

/**
 * RD AC-14, AC-27, AC-28, AC-30: the drill-down of one company: its sides, its endpoints (with month sparklines)
 * and its counterparts. Σ endpoints = the company row; Σ counterparts = the side's total; self-trade is not a counterpart.
 *
 * Sky Apex sells (Sky) and buys (Apex). Sky has two endpoints; Apex buys from Sky itself (self-trade), from Moon
 * and from a third seller, Vega.
 */
class ByCompanyDrillDownTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;
    use SeedsMarket;

    private int $company;

    /** @var array<string, int> */
    private array $endpoint = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpClickHouse();
        $this->seedMarket();

        $vega = SspCompany::factory()->create(['name' => 'Vega Supply']);
        $this->endpoint['vega'] = SettingsSsp::factory()->forCompany($vega)->create(['region' => 'EU'])->id;
        $this->endpoint['skyTwo'] = SettingsSsp::factory()->forCompany($this->sky)->prebid()->create(['region' => 'APAC'])->id;
        $this->endpoint['sky'] = $this->endpointOf('ssp_settings', $this->sky->id);
        $this->endpoint['moon'] = $this->endpointOf('ssp_settings', $this->moon->id);
        $this->endpoint['apex'] = $this->endpointOf('dsp_settings', $this->apex->id);
        $this->endpoint['beta'] = $this->endpointOf('dsp_settings', $this->beta->id);

        foreach ([['ssp_companies', $this->sky], ['ssp_companies', $this->moon], ['ssp_companies', $vega], ['dsp_companies', $this->apex], ['dsp_companies', $this->beta]] as [$table, $account]) {
            $id = DB::table('companies')->insertGetId(['name' => $account->name, 'created_at' => now(), 'updated_at' => now()]);
            DB::table($table)->where('id', $account->id)->update(['company_id' => $id]);
        }
        // Sky and Apex are one company: Sky's company takes over Apex.
        $this->company = (int) DB::table('ssp_companies')->where('id', $this->sky->id)->value('company_id');
        DB::table('dsp_companies')->where('id', $this->apex->id)->update(['company_id' => $this->company]);

        $this->insertStatistics([
            ['YMD' => '2026-02-03', 'sspId' => $this->endpoint['skyTwo'], 'dspId' => $this->endpoint['beta'], 'dspSpend' => 80, 'sspSpend' => 50],
            ['YMD' => '2026-01-10', 'sspId' => $this->endpoint['moon'], 'dspId' => $this->endpoint['apex'], 'dspSpend' => 60, 'sspSpend' => 40],
            ['YMD' => '2026-01-11', 'sspId' => $this->endpoint['vega'], 'dspId' => $this->endpoint['apex'], 'dspSpend' => 30, 'sspSpend' => 20],
            ['YMD' => '2026-01-12', 'sspId' => $this->endpoint['sky'], 'dspId' => $this->endpoint['apex'], 'dspSpend' => 10, 'sspSpend' => 5], // self-trade
        ]);
        $this->app->make(ClickHouseSchemaService::class)->reloadDictionaries();
    }

    public function test_the_sides_of_a_company_add_up_to_the_company(): void
    {
        $company = $this->rows(['dimensions' => ['companyId', 'companyName', 'companySides'], 'metrics' => ['netProfit']]);
        $sides = $this->rows(['dimensions' => ['side'], 'metrics' => ['netProfit']]);

        $this->assertSame(['buyer', 'seller'], array_column($sides, 'side') === ['seller', 'buyer'] ? ['buyer', 'seller'] : array_column($sides, 'side'));
        $this->assertEqualsWithDelta($company[0]['netProfit'], array_sum(array_column($sides, 'netProfit')), 0.005);
    }

    public function test_endpoints_add_up_to_the_company_and_carry_side_region_and_protocol(): void
    {
        $metrics = ['sspSpend', 'dspSpend', 'netBoughtSold', 'netProfit'];
        $company = $this->rows(['dimensions' => ['companyId'], 'metrics' => $metrics])[0];
        $endpoints = $this->rows(['dimensions' => ['endpointId', 'endpointSide', 'endpointRegion', 'endpointProtocol'], 'metrics' => $metrics, 'comparison' => true]);

        $this->assertCount(3, $endpoints); // sky, skyTwo (seller side), apex (buyer side): the endpoints with deals
        foreach (['netProfit', 'netBoughtSold'] as $metric) {
            $this->assertEqualsWithDelta($company[$metric], array_sum(array_column($endpoints, $metric)), 0.005, $metric);
        }
        $this->assertEqualsWithDelta($company['sspSpend'], array_sum(array_column($endpoints, 'sspSpend')), 0.005);
        $this->assertEqualsWithDelta($company['dspSpend'], array_sum(array_column($endpoints, 'dspSpend')), 0.005);

        $two = array_column($endpoints, null, 'endpointId')[$this->endpoint['skyTwo']];
        $this->assertSame(['endpointId', 'endpointSide', 'endpointRegion', 'endpointProtocol', 'sspSpend', 'dspSpend', 'netBoughtSold', 'netProfit'], array_slice(array_keys($two), 0, 8));
        $this->assertSame(['seller', 'APAC', 'prebid'], [$two['endpointSide'], $two['endpointRegion'], $two['endpointProtocol']]);
        $this->assertNull($two['dspSpend']); // a seller endpoint has no buyer side
        $this->assertEquals(50, $two['sspSpend']);
        $this->assertEquals(-50, $two['netBoughtSold']);
        $this->assertArrayHasKey('netProfitComparison', $two);
    }

    public function test_endpoint_months_are_sparklines_by_endpoint_id(): void
    {
        $rows = $this->rows(['dateFrom' => '2025-12-01', 'dateTo' => '2026-02-28', 'dimensions' => ['endpointId', 'dateMonth'], 'metrics' => ['netProfit'], 'dateGroup' => 'month']);

        $two = array_column($rows, null, 'endpointId')[$this->endpoint['skyTwo']];
        $this->assertSame(['endpointId', '2025-12__netProfit', '2026-01__netProfit', '2026-02__netProfit'], array_keys($two));
        $this->assertEquals(0, $two['2026-01__netProfit']);
        $this->assertEquals(80 * 0.9 - 50, $two['2026-02__netProfit']);
    }

    public function test_counterparts_add_up_to_the_side_without_the_self_trade_ordered_by_volume(): void
    {
        $buyer = $this->rows(['dimensions' => ['counterpartCompanyId', 'counterpartCompanyName'], 'metrics' => ['dspSpend'], 'filters' => [$this->company(), ['name' => 'side', 'operator' => '=', 'value' => 'buyer']]]);
        $side = $this->rows(['dimensions' => ['side'], 'metrics' => ['dspSpend'], 'filters' => [$this->company(), ['name' => 'side', 'operator' => '=', 'value' => 'buyer']]]);
        $seller = $this->rows(['dimensions' => ['counterpartCompanyId', 'counterpartCompanyName'], 'metrics' => ['sspSpend'], 'filters' => [$this->company(), ['name' => 'side', 'operator' => '=', 'value' => 'seller']]]);

        // Apex bought from Moon 60, Vega 30, Sky 100 (the seeded deal; Sky is its own company: not a counterpart) and 10 from itself.
        $this->assertSame(['Moon Supply', 'Vega Supply'], array_column($buyer, 'counterpartCompanyName'));
        $this->assertEquals([60, 30], array_column($buyer, 'dspSpend'));
        $this->assertSame(['counterpartCompanyId', 'counterpartCompanyName', 'dspSpend'], array_keys($buyer[0]));
        $this->assertNotNull($buyer[0]['counterpartCompanyId']);
        // Σ counterparts = the side total, less what the company bought from itself (self-trade is out of counterparts only).
        $this->assertEquals(100 + 60 + 30 + 10, $side[0]['dspSpend']);
        $this->assertEquals($side[0]['dspSpend'] - 10 - 100, array_sum(array_column($buyer, 'dspSpend')));
        // Sky sold to Apex (itself), and to Beta.
        $this->assertSame(['Beta Demand'], array_column($seller, 'counterpartCompanyName'));
        $this->assertEquals(50, $seller[0]['sspSpend']);
    }

    /**
     * @param  array<string, mixed>  $override
     * @return list<array<string, mixed>>
     */
    private function rows(array $override): array
    {
        $payload = ['dateFrom' => '2026-01-01', 'dateTo' => '2026-02-28', 'filters' => [$this->company()], ...$override];

        return $this->postJson('/api/v1/reports/by-company', $payload, $this->asExchange())->assertOk()->json('data');
    }

    /**
     * @return array{name: string, operator: string, value: int}
     */
    private function company(): array
    {
        return ['name' => 'companyId', 'operator' => '=', 'value' => $this->company];
    }

    private function endpointOf(string $table, int $account): int
    {
        return (int) DB::table($table)->where('account_id', $account)->value('id');
    }
}

<?php

namespace Tests\Feature\Company;

use Exchange\Infrastructure\ClickHouse\ClickHouseSchemaService;
use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SspCompany;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\Feature\Access\Concerns\SeedsMarket;
use Tests\TestCase;

/**
 * RD AC-4, AC-6, AC-8, AC-16: totals, months, weeks and days, sparklines and the comparison with the previous window.
 * The market: Apex buys from Sky (100 / 70, Jan 15) and Beta from Moon (200 / 150, Jan 20), both buyers keep 10 % of
 * the spend; a Dec 30 deal (Beta from Moon, 40 / 10) and a Feb 2 deal (Apex from Sky, 50 / 30) frame January.
 */
class ByCompanyTimeTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;
    use SeedsMarket;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpClickHouse();
        $this->seedMarket();
        foreach ([['ssp_companies', $this->sky], ['ssp_companies', $this->moon], ['dsp_companies', $this->apex], ['dsp_companies', $this->beta]] as [$table, $account]) {
            $id = DB::table('companies')->insertGetId(['name' => $account->name, 'created_at' => now(), 'updated_at' => now()]);
            DB::table($table)->where('id', $account->id)->update(['company_id' => $id]);
        }
        $this->insertStatistics([
            ['YMD' => '2025-12-30', 'sspId' => $this->endpoint($this->moon), 'dspId' => $this->endpoint($this->beta), 'dspSpend' => 40, 'sspSpend' => 10],
            ['YMD' => '2026-02-02', 'sspId' => $this->endpoint($this->sky), 'dspId' => $this->endpoint($this->apex), 'dspSpend' => 50, 'sspSpend' => 30],
        ]);
        $this->app->make(ClickHouseSchemaService::class)->reloadDictionaries();
    }

    public function test_the_total_is_one_row_from_sums(): void
    {
        $row = $this->rows(['dimensions' => [], 'metrics' => ['dspSpend', 'sspSpend', 'profit', 'margin', 'netProfitDeduction', 'netProfit', 'netBoughtSold']])[0];

        $this->assertSame(['dspSpend', 'sspSpend', 'profit', 'margin', 'netProfitDeduction', 'netProfit', 'netBoughtSold'], array_keys($row));
        $this->assertEquals(300, $row['dspSpend']);
        $this->assertEquals(220, $row['sspSpend']);
        $this->assertEquals(80, $row['profit']);
        $this->assertEquals(26.67, $row['margin']);
        $this->assertEquals(50, $row['netProfit']);
        $this->assertEquals(30, $row['netProfitDeduction']);
        $this->assertEquals(80, $row['netBoughtSold']);
        $this->assertEquals($row['profit'] - $row['netProfitDeduction'], $row['netProfit']);
    }

    public function test_the_comparison_is_the_previous_window_of_equal_length(): void
    {
        $row = $this->rows(['dateFrom' => '2026-01-01', 'dateTo' => '2026-01-31', 'dimensions' => [], 'metrics' => ['dspSpend', 'netProfit'], 'comparison' => true])[0];

        $this->assertSame(['dspSpend', 'netProfit', 'dspSpendComparison', 'netProfitComparison'], array_keys($row));
        $this->assertEquals(40, $row['dspSpendComparison']); // Dec 1 - Dec 31
        $this->assertEquals(26, $row['netProfitComparison']);
    }

    public function test_an_explicit_comparison_window_wins_and_an_empty_one_is_zero_and_null(): void
    {
        $row = $this->rows(['dimensions' => [], 'metrics' => ['dspSpend', 'margin'], 'comparison' => true, 'dateFromComparison' => '2025-06-01', 'dateToComparison' => '2025-06-30'])[0];

        $this->assertEquals(0, $row['dspSpendComparison']);
        $this->assertNull($row['marginComparison']);
    }

    public function test_months_are_pivoted_and_an_empty_month_is_a_column_of_zeros(): void
    {
        $row = $this->rows(['dateFrom' => '2025-11-01', 'dateTo' => '2026-02-28', 'dimensions' => ['dateMonth'], 'metrics' => ['dspSpend', 'netProfit'], 'dateGroup' => 'month'])[0];

        $this->assertSame([
            '2025-11__dspSpend', '2025-12__dspSpend', '2026-01__dspSpend', '2026-02__dspSpend',
            '2025-11__netProfit', '2025-12__netProfit', '2026-01__netProfit', '2026-02__netProfit',
        ], array_keys($row));
        $this->assertEquals([0, 40, 300, 50], [$row['2025-11__dspSpend'], $row['2025-12__dspSpend'], $row['2026-01__dspSpend'], $row['2026-02__dspSpend']]);
        $this->assertEquals([0, 26, 50, 15], [$row['2025-11__netProfit'], $row['2025-12__netProfit'], $row['2026-01__netProfit'], $row['2026-02__netProfit']]);
    }

    public function test_weeks_are_iso_weeks_and_days_are_dates(): void
    {
        $weeks = $this->rows(['dateFrom' => '2026-01-12', 'dateTo' => '2026-01-25', 'dimensions' => ['dateWeek'], 'metrics' => ['dspSpend'], 'dateGroup' => 'week'])[0];
        $days = $this->rows(['dateFrom' => '2026-01-14', 'dateTo' => '2026-01-16', 'dimensions' => ['date'], 'metrics' => ['dspSpend'], 'dateGroup' => 'day'])[0];

        $this->assertEquals(['2026-03__dspSpend' => 100, '2026-04__dspSpend' => 200], $weeks);
        $this->assertEquals(['2026-01-14__dspSpend' => 0, '2026-01-15__dspSpend' => 100, '2026-01-16__dspSpend' => 0], $days);
    }

    public function test_a_period_pivot_with_comparison_also_has_the_window_totals(): void
    {
        $row = $this->rows(['dateFrom' => '2026-01-01', 'dateTo' => '2026-01-31', 'dimensions' => ['dateWeek'], 'metrics' => ['netProfit'], 'dateGroup' => 'week', 'comparison' => true])[0];

        $keys = array_keys($row);
        $this->assertSame(['netProfit', 'netProfitComparison'], array_slice($keys, -2));
        $this->assertEquals(50, $row['netProfit']);
        $this->assertEquals(26, $row['netProfitComparison']);
    }

    public function test_company_rows_by_month_are_sparklines_that_add_up_to_the_company(): void
    {
        $spark = array_column($this->rows(['dateFrom' => '2025-12-01', 'dateTo' => '2026-02-28', 'dimensions' => ['companyId', 'dateMonth'], 'metrics' => ['netProfit'], 'dateGroup' => 'month']), null, 'companyId');
        $company = array_column($this->rows(['dateFrom' => '2025-12-01', 'dateTo' => '2026-02-28', 'dimensions' => ['companyId', 'companyName'], 'metrics' => ['netProfit']]), null, 'companyId');

        $this->assertCount(4, $spark);
        foreach ($company as $id => $row) {
            $this->assertSame(['companyId', '2025-12__netProfit', '2026-01__netProfit', '2026-02__netProfit'], array_keys($spark[$id]));
            $this->assertEqualsWithDelta($row['netProfit'], $spark[$id]['2025-12__netProfit'] + $spark[$id]['2026-01__netProfit'] + $spark[$id]['2026-02__netProfit'], 0.005);
        }
        $apex = $company[DspCompany::query()->where('name', 'Apex Demand')->value('company_id')];
        $this->assertEquals(20 + 15, $apex['netProfit']); // 100 * .9 - 70 and 50 * .9 - 30
    }

    public function test_company_rows_carry_a_comparison_and_a_month_pivot_with_totals(): void
    {
        $rows = $this->rows([
            'dateFrom' => '2026-01-01', 'dateTo' => '2026-01-31', 'dimensions' => ['companyId', 'companyName', 'companySides', 'dateMonth'],
            'metrics' => ['dspSpend'], 'dateGroup' => 'month', 'comparison' => true, 'orderField' => 'dspSpend',
        ]);

        $beta = array_column($rows, null, 'companyName')['Beta Demand'];
        $this->assertSame(['companyId', 'companyName', 'companySides', '2026-01__dspSpend', 'dspSpend', 'dspSpendComparison'], array_keys($beta));
        $this->assertEquals([200, 200, 40], [$beta['2026-01__dspSpend'], $beta['dspSpend'], $beta['dspSpendComparison']]);
        $this->assertSame('Beta Demand', $rows[0]['companyName']); // ordered by the requested metric, largest first
    }

    public function test_a_ratio_per_company_is_combined_from_sums_not_averaged(): void
    {
        $rows = $this->rows(['dimensions' => ['companyName'], 'metrics' => ['margin', 'ecpmDsp', 'ecpmSsp']]);

        $apex = array_column($rows, null, 'companyName')['Apex Demand'];
        $this->assertEquals(30.0, $apex['margin']); // (100 - 70) / 100
        $this->assertEquals(100.0, $apex['ecpmDsp']); // 100 / 1000 impressions * 1000
        $this->assertNull($apex['ecpmSsp']); // Apex does not sell
    }

    /**
     * @param  array<string, mixed>  $override
     * @return list<array<string, mixed>>
     */
    private function rows(array $override): array
    {
        $payload = ['dateFrom' => '2026-01-01', 'dateTo' => '2026-01-31', 'dimensions' => [], 'metrics' => ['netProfit'], ...$override];

        return $this->postJson('/api/v1/reports/by-company', $payload, $this->asExchange())->assertOk()->json('data');
    }

    private function endpoint(DspCompany|SspCompany $account): int
    {
        return (int) DB::table($account instanceof DspCompany ? 'dsp_settings' : 'ssp_settings')->where('account_id', $account->id)->value('id');
    }
}

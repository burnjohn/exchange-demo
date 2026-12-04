<?php

declare(strict_types=1);

namespace Tests\Feature\Reporting;

use Carbon\Carbon;
use Exchange\Domain\Reporting\MetricNotAvailable;
use Exchange\Domain\Reporting\ReportFilter;
use Exchange\Domain\Reporting\ReportRequest;
use Exchange\Domain\Reporting\Reports\TrafficStatistics;
use Exchange\Domain\Reporting\StatisticsStore;
use Exchange\Domain\Reporting\StatisticsTable;
use Exchange\Infrastructure\ClickHouse\TableRequest;
use Exchange\Infrastructure\ClickHouse\TableSelector;
use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SettingsDsp;
use Exchange\Infrastructure\Persistence\Models\SettingsSsp;
use Exchange\Infrastructure\Persistence\Models\SspCompany;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\TestCase;

/**
 * Traffic charts v2, AC-13 and AC-17: the statistics behind the charts. Σ by hour = Σ by country = Σ by device =
 * the total, the weekday follows the date, and every query reads the raw table (the only one with the hour).
 */
final class TrafficStatisticsTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;

    private SettingsSsp $sky;

    private SettingsSsp $moon;

    private SettingsDsp $apex;

    private SettingsDsp $beta;

    /** @var array<string, int> */
    private array $managers = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpClickHouse();

        // Sky is managed by Mia, Apex by Noor; Moon and Beta have no manager. Revenue share 0: net profit = spend - payout.
        foreach (['mia' => 'Mia', 'noor' => 'Noor'] as $key => $name) {
            $this->managers[$key] = DB::table('users')->insertGetId(['name' => $name, 'email' => "$key@example.test", 'role' => 'account-manager', 'created_at' => now(), 'updated_at' => now()]);
        }
        $this->sky = SettingsSsp::factory()->forCompany(SspCompany::factory()->create(['name' => 'Sky', 'account_manager_id' => $this->managers['mia']]))->create();
        $this->moon = SettingsSsp::factory()->forCompany(SspCompany::factory()->create(['name' => 'Moon']))->create();
        $this->apex = SettingsDsp::factory()->forCompany(DspCompany::factory()->create(['name' => 'Apex', 'account_manager_id' => $this->managers['noor']]))->revenueShare(0)->create();
        $this->beta = SettingsDsp::factory()->forCompany(DspCompany::factory()->create(['name' => 'Beta']))->revenueShare(0)->create();

        // 2026-01-15 is a Thursday, 2026-01-18 a Sunday.
        $this->insertStatistics([
            $this->row('2026-01-15', 9, $this->sky, $this->apex, 'USA', 2, spend: 100, payout: 60, requests: 1000, bids: 500, wins: 300, impressions: 280, clicks: 7),
            $this->row('2026-01-15', 21, $this->sky, $this->apex, 'USA', 4, spend: 50, payout: 30, requests: 400, bids: 200, wins: 100, impressions: 95, clicks: 3),
            $this->row('2026-01-15', 21, $this->moon, $this->beta, 'DEU', 3, spend: 80, payout: 50, requests: 600, bids: 300, wins: 150, impressions: 140, clicks: 2),
            $this->row('2026-01-18', 9, $this->moon, $this->apex, 'FRA', 2, spend: 20, payout: 15, requests: 100, bids: 40, wins: 20, impressions: 18, clicks: 1),
            // unpaid inventory: the buyer paid, the seller was not paid and the raw table counts no impressions for it
            $this->row('2026-01-18', 22, $this->moon, $this->beta, 'DEU', 3, spend: 10, payout: 8, requests: 50, bids: 10, wins: 5, impressions: 4, clicks: 0, inventory: 'nopay'),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function row(string $day, int $hour, SettingsSsp $ssp, SettingsDsp $dsp, string $country, int $device, float $spend, float $payout, int $requests, int $bids, int $wins, int $impressions, int $clicks, string $inventory = ''): array
    {
        return [
            'YMD' => $day, 'YMDH' => sprintf('%s %02d:00:00', $day, $hour), 'sspId' => $ssp->id, 'dspId' => $dsp->id,
            'country' => $country, 'deviceType' => $device, 'dspSpend' => $spend, 'sspSpend' => $payout,
            'requests' => $requests, 'bids' => $bids, 'wins' => $wins, 'impressions' => $impressions, 'clicks' => $clicks,
            'inventoryId' => $inventory,
        ];
    }

    /**
     * @param  list<string>  $dimensions
     * @param  list<string>  $metrics
     * @param  list<ReportFilter>  $filters
     * @return list<array<string, mixed>>
     */
    private function stats(array $dimensions, array $metrics, array $filters = [], string $from = '2026-01-01', string $to = '2026-01-31'): array
    {
        $page = $this->app->make(StatisticsStore::class)->run(
            TrafficStatistics::definition(),
            new ReportRequest($from, $to, $dimensions, $metrics, $filters),
        );

        return array_values($page['data']);
    }

    public function test_ac_17_hours_countries_and_devices_each_add_up_to_the_total(): void
    {
        foreach (['netProfit', 'impressions', 'wins'] as $metric) {
            $total = (float) $this->stats([], [$metric])[0][$metric];

            foreach ([['hour'], ['country'], ['deviceType'], ['weekday', 'hour']] as $dimensions) {
                $sum = array_sum(array_map(fn (array $row): float => (float) $row[$metric], $this->stats($dimensions, [$metric])));
                $this->assertEqualsWithDelta($total, $sum, 0.005, "$metric by ".implode(', ', $dimensions));
            }
        }
        // 40 + 20 + 30 + 5 + 10 (the unpaid row pays the seller nothing), and 280 + 95 + 140 + 18 impressions (unpaid ones are not counted)
        $this->assertEqualsWithDelta(105, (float) $this->stats([], ['netProfit'])[0]['netProfit'], 0.005);
        $this->assertEquals(533, (int) $this->stats([], ['impressions'])[0]['impressions']);
    }

    public function test_ac_13_the_weekday_follows_the_date_monday_is_1(): void
    {
        $rows = $this->stats(['weekday', 'hour'], ['impressions']);

        $byCell = [];
        foreach ($rows as $row) {
            $byCell[$row['weekday'].'-'.$row['hour']] = (int) $row['impressions'];
        }
        ksort($byCell);

        // Thursday = 4, Sunday = 7. The unpaid row (Sunday 22:00) has no impressions on the raw table.
        $this->assertSame(['4-21' => 235, '4-9' => 280, '7-22' => 0, '7-9' => 18], $byCell);
    }

    public function test_ac_13_the_hour_is_the_hour_of_the_row_even_for_a_whole_month_the_monthly_table_would_serve(): void
    {
        $hours = array_map('intval', array_column($this->stats(['hour'], ['impressions', 'wins'], [], '2026-01-01', '2026-01-31'), 'hour'));
        sort($hours);

        $this->assertSame([9, 21, 22], $hours, 'the monthly table has no hour (it would answer 0)');
    }

    public function test_the_funnel_counts_and_money_by_persona_are_the_registry_metrics(): void
    {
        $row = $this->stats([], ['requests', 'bids', 'wins', 'impressions', 'clicks', 'dspSpend', 'sspSpend'])[0];

        $this->assertSame([2150, 1050, 575, 533, 13], [(int) $row['requests'], (int) $row['bids'], (int) $row['wins'], (int) $row['impressions'], (int) $row['clicks']]);
        $this->assertEqualsWithDelta(260, (float) $row['dspSpend'], 0.005);
        // the unpaid row's payout counts as 0
        $this->assertEqualsWithDelta(155, (float) $row['sspSpend'], 0.005);
    }

    public function test_a_company_filter_narrows_to_its_account_on_one_side(): void
    {
        $sky = $this->stats([], ['impressions'], [new ReportFilter('sspCompanyId', '=', $this->sky->account_id)])[0];
        $beta = $this->stats([], ['impressions'], [new ReportFilter('dspCompanyId', '=', $this->beta->account_id)])[0];

        $this->assertEquals(375, (int) $sky['impressions']);
        $this->assertEquals(140, (int) $beta['impressions']);
    }

    public function test_a_manager_filter_takes_the_rows_where_either_account_is_the_managers(): void
    {
        // Mia manages Sky (rows 1-2: 375), Noor manages Apex (rows 1, 2 and 4: 375 + 18)
        $this->assertEquals(375, (int) $this->stats([], ['impressions'], [new ReportFilter('accountManagerId', '=', $this->managers['mia'])])[0]['impressions']);
        $this->assertEquals(393, (int) $this->stats([], ['impressions'], [new ReportFilter('accountManagerId', '=', $this->managers['noor'])])[0]['impressions']);
        $nobody = $this->stats([], ['impressions'], [new ReportFilter('accountManagerId', '=', 99999)]);
        $this->assertSame(0, (int) ($nobody[0]['impressions'] ?? 0));
    }

    public function test_the_table_is_pinned_to_the_raw_table_and_the_selector_refuses_what_it_cannot_serve(): void
    {
        $selector = $this->app->make(TableSelector::class);
        $request = fn (array $columns, ?StatisticsTable $pinned): TableRequest => new TableRequest(null, $columns, [], Carbon::parse('2026-01-01'), Carbon::parse('2026-01-31'), $pinned);

        // Without the pin a month of net profit and impressions by a date column goes to the hourly rollup or the monthly table.
        $this->assertNotSame(StatisticsTable::Platform, $selector->select($request(['dateMonth', 'impressions'], null))->table);
        $this->assertSame(StatisticsTable::Platform, $selector->select($request(['hour', 'impressions'], StatisticsTable::Platform))->table);
        $this->assertFalse($selector->select($request(['hour', 'impressions'], StatisticsTable::Platform))->resetTimezone);

        $this->expectException(MetricNotAvailable::class);
        $selector->select($request(['hour', 'wins'], StatisticsTable::EndpointHourly));
    }

    public function test_the_definition_pins_the_raw_table_and_allows_only_its_own_names(): void
    {
        $definition = TrafficStatistics::definition();

        $this->assertSame(StatisticsTable::Platform, $definition->table);
        $this->assertSame(['weekday', 'hour', 'country', 'deviceType'], array_keys($definition->dimensions));
        $this->assertNotSame([], $definition->violations(new ReportRequest('2026-01-01', '2026-01-31', ['sspCompanyName'], ['wins'])));
        $this->assertSame([], $definition->violations(new ReportRequest('2026-01-01', '2026-01-31', ['country'], ['wins'])));
    }
}

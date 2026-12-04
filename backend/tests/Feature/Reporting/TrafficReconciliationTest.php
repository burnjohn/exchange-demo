<?php

declare(strict_types=1);

namespace Tests\Feature\Reporting;

use Illuminate\Foundation\Testing\DatabaseTruncation;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\Feature\Reporting\Concerns\SeedsTraffic;
use Tests\TestCase;

/**
 * Traffic charts v2, AC-21 and AC-17: the numbers on the traffic screen are the numbers of the other reports. The
 * monthly margin equals the by-company margin of the month, and the total of the measure equals the
 * `platform-statistics` total of the same period (which has no loss-making filter), so nobody can add the screens up
 * to two different answers.
 */
final class TrafficReconciliationTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;
    use SeedsTraffic;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpClickHouse();
        $this->seedTraffic();
    }

    /**
     * @return array<string, mixed>
     */
    private function traffic(string $measure, string $from = '2026-09-01', string $to = '2026-11-30'): array
    {
        return $this->postJson('/api/v1/reports/traffic', ['period' => ['from' => $from, 'to' => $to], 'measure' => $measure], $this->asExchange())->assertOk()->json();
    }

    public function test_ac_21_the_margin_of_every_month_is_the_by_company_margin_of_that_month(): void
    {
        $months = $this->traffic('money')['concentration']['months'];
        $this->assertCount(12, $months);

        $withDeals = 0;
        foreach ($months as $month) {
            $first = $month['month'].'-01';
            $last = date('Y-m-t', strtotime($first));
            $row = $this->postJson('/api/v1/reports/by-company', [
                'dateFrom' => $first, 'dateTo' => $last, 'dimensions' => ['dateMonth'], 'metrics' => ['margin'], 'dateGroup' => 'month',
            ], $this->asExchange())->assertOk()->json('data.0');

            $expected = $row["{$month['month']}__margin"] ?? null;
            $this->assertEqualsWithDelta((float) ($expected ?? 0), $month['margin'], 0.005, $month['month']);
            $withDeals += $expected === null ? 0 : 1;
        }
        // Jul, Aug, Oct and Nov 2026 have deals (Dec 2026 is outside the 12 months of a Sep - Nov period): the comparison above is not a comparison of zeros
        $this->assertSame(4, $withDeals);
    }

    public function test_ac_17_the_money_total_is_the_platform_statistics_net_profit_of_the_same_period(): void
    {
        $traffic = $this->traffic('money');
        $platform = $this->postJson('/api/v1/reports/platform-statistics', [
            'dateFrom' => '2026-09-01', 'dateTo' => '2026-11-30', 'dimensions' => [], 'metrics' => ['netProfit'],
        ], $this->asExchange())->assertOk()->json('data.0');

        $this->assertEqualsWithDelta(170, $platform['netProfit'], 0.005);
        $this->assertEqualsWithDelta($platform['netProfit'], $traffic['total'], 0.005);
        // a loss-making deal (Moon -> Apex, -10) is in the total: the traffic screen sends no `profit > 0` filter
        $this->assertEqualsWithDelta(-10, $traffic['countries'][2]['value'], 0.005);
    }

    public function test_ac_17_the_impressions_total_is_the_platform_statistics_impressions_of_the_same_period(): void
    {
        $traffic = $this->traffic('impressions');
        $platform = $this->postJson('/api/v1/reports/platform-statistics', [
            'dateFrom' => '2026-09-01', 'dateTo' => '2026-11-30', 'dimensions' => [], 'metrics' => ['impressions'],
        ], $this->asExchange())->assertOk()->json('data.0');

        $this->assertSame(970, (int) $platform['impressions']);
        $this->assertSame((int) $platform['impressions'], $traffic['total']);
    }

    public function test_ac_17_a_company_total_is_what_the_by_company_report_says_it_earned(): void
    {
        $sky = $this->postJson('/api/v1/reports/traffic', [
            'period' => ['from' => '2026-09-01', 'to' => '2026-11-30'], 'measure' => 'money',
            'companyId' => $this->companyIds['Sky'], 'side' => 'seller',
        ], $this->asExchange())->assertOk()->json();

        $row = $this->postJson('/api/v1/reports/by-company', [
            'dateFrom' => '2026-09-01', 'dateTo' => '2026-11-30', 'dimensions' => ['companyId', 'companyName'], 'metrics' => ['netProfit', 'sspSpend'],
            'filters' => [['name' => 'companyId', 'operator' => '=', 'value' => $this->companyIds['Sky']]],
        ], $this->asExchange())->assertOk()->json('data.0');

        // Sky only sells: its by-company net profit is the net profit of its seller side
        $this->assertEqualsWithDelta($row['netProfit'], $sky['total'], 0.005);
    }
}

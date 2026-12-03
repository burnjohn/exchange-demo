<?php

declare(strict_types=1);

namespace Tests\Feature\Reporting;

use DateTimeImmutable;
use Exchange\Application\Reporting\RunTraffic;
use Exchange\Domain\Access\AccessPolicy;
use Exchange\Domain\Access\Actor;
use Exchange\Domain\Access\Persona;
use Exchange\Domain\Company\CompanyRepository;
use Exchange\Domain\Reporting\InvalidReportRequest;
use Exchange\Domain\Reporting\ReportCatalog;
use Exchange\Domain\Reporting\StatisticsStore;
use Exchange\Infrastructure\ClickHouse\ClickHouseSchemaService;
use Exchange\Infrastructure\Persistence\Models\SettingsDsp;
use Exchange\Infrastructure\Persistence\Models\SettingsSsp;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\Feature\Reporting\Concerns\SeedsTraffic;
use Tests\TestCase;

/**
 * Traffic charts v2, the use case: AC-4 (company, side and manager narrow the funnel, heatmap and lists; the 12-month
 * card stays exchange-wide), AC-10 (previous period, "New"), AC-20 (concentration), AC-24 (partial month), and the
 * scope of a buyer, a seller and a company on both sides. Numbers are worked out by hand from `SeedsTraffic`.
 */
final class TrafficTest extends TestCase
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
    private function traffic(Actor $actor, string $measure = 'money', string $from = '2026-09-01', string $to = '2026-11-30', ?int $companyId = null, ?string $side = null, ?int $managerId = null, string $today = '2026-12-02'): array
    {
        $useCase = new RunTraffic(
            $this->app->make(StatisticsStore::class),
            $this->app->make(ReportCatalog::class),
            $this->app->make(AccessPolicy::class),
            $this->app->make(CompanyRepository::class),
            fn (): DateTimeImmutable => new DateTimeImmutable($today),
        );

        return $useCase->handle($actor, $from, $to, $measure, $companyId, $side, $managerId);
    }

    /**
     * @param  array<string, mixed>  $traffic
     * @return array<string, array{count: int, previous: int}>
     */
    private function steps(array $traffic): array
    {
        $steps = [];
        foreach ($traffic['funnel'] as $step) {
            $steps[$step['step']] = ['count' => $step['count'], 'previous' => $step['previous']];
        }

        return $steps;
    }

    private function bothSidedSeller(): Actor
    {
        return Actor::seller($this->brightSupply->id, 'BrightBid', [Persona::Buyer, Persona::Seller]);
    }

    private function bothSidedBuyer(): Actor
    {
        return Actor::buyer($this->brightDemand->id, 'BrightBid', [Persona::Buyer, Persona::Seller]);
    }

    public function test_ac_4_the_whole_exchange_has_five_steps_money_and_both_periods(): void
    {
        $traffic = $this->traffic(Actor::exchange());

        $this->assertSame('exchange', $traffic['side']);
        $this->assertSame(['from' => '2026-09-01', 'to' => '2026-11-30'], $traffic['period']);
        $this->assertSame(['from' => '2026-06-01', 'to' => '2026-08-31', 'hasData' => true], $traffic['previousPeriod']);
        $this->assertNull($traffic['partial']);
        $this->assertSame(['requests', 'bids', 'wins', 'impressions', 'clicks'], array_column($traffic['funnel'], 'step'));
        $this->assertSame([
            'requests' => ['count' => 4900, 'previous' => 1400],
            'bids' => ['count' => 2000, 'previous' => 700],
            'wins' => ['count' => 1050, 'previous' => 400],
            'impressions' => ['count' => 970, 'previous' => 375],
            'clicks' => ['count' => 31, 'previous' => 12],
        ], $this->steps($traffic));
        // net profit: 80 + 30 - 10 + 40 + 30, and 40 + 25 before
        $this->assertEqualsWithDelta(170, $traffic['total'], 0.005);
        $this->assertEqualsWithDelta(65, $traffic['previousTotal'], 0.005);
    }

    public function test_ac_13_the_heatmap_holds_sums_by_weekday_and_hour_and_the_days_of_each_weekday(): void
    {
        $heatmap = $this->traffic(Actor::exchange())['heatmap'];

        $this->assertCount(7, $heatmap['values']);
        $this->assertCount(24, $heatmap['values'][0]);
        $this->assertEqualsWithDelta(80, $heatmap['values'][3][21], 0.005); // Thursday 21:00 (C1)
        $this->assertEqualsWithDelta(30, $heatmap['values'][3][9], 0.005); // Thursday 09:00 (C2)
        $this->assertEqualsWithDelta(-10, $heatmap['values'][0][5], 0.005); // Monday 05:00, a loss (C3)
        $this->assertEqualsWithDelta(70, $heatmap['values'][1][12], 0.005); // Tuesday 12:00 (C4 and C5)
        $this->assertEqualsWithDelta(0, $heatmap['values'][6][0], 0.005);
        $this->assertSame([13, 13, 13, 13, 13, 13, 13], $heatmap['daysPerWeekday']);
        $this->assertEqualsWithDelta(170, array_sum(array_map('array_sum', $heatmap['values'])), 0.005);
    }

    public function test_ac_16_ac_17_countries_and_devices_add_up_to_the_total_with_their_previous_values(): void
    {
        $traffic = $this->traffic(Actor::exchange());

        $this->assertSame(['USA', 'DEU', 'FRA'], array_column($traffic['countries'], 'code'));
        $this->assertEqualsWithDelta([150, 30, -10], array_column($traffic['countries'], 'value'), 0.005);
        $this->assertEqualsWithDelta([40, 25, 0], array_column($traffic['countries'], 'previous'), 0.005);
        $this->assertNull($traffic['other']);
        $this->assertSame([4, 2, 3], array_column($traffic['devices'], 'code'));
        $this->assertEqualsWithDelta([110, 70, -10], array_column($traffic['devices'], 'value'), 0.005);
        $this->assertEqualsWithDelta($traffic['total'], array_sum(array_column($traffic['countries'], 'value')), 0.005);
        $this->assertEqualsWithDelta($traffic['total'], array_sum(array_column($traffic['devices'], 'value')), 0.005);
    }

    public function test_ac_12_impressions_is_the_other_measure_and_a_count(): void
    {
        $traffic = $this->traffic(Actor::exchange(), 'impressions');

        $this->assertSame(970, $traffic['total']);
        $this->assertSame(375, $traffic['previousTotal']);
        $this->assertSame(560, $traffic['heatmap']['values'][3][21]);
        $this->assertSame([745, 180, 45], array_column($traffic['countries'], 'value')); // USA 560 + 90 + 95, DEU 180, FRA 45
    }

    public function test_ac_16_more_than_eight_countries_fold_into_other(): void
    {
        $ssp = SettingsSsp::query()->where('account_id', $this->sky->id)->firstOrFail();
        $dsp = SettingsDsp::query()->where('account_id', $this->beta->id)->firstOrFail();
        $rows = [];
        foreach (['AAA', 'BBB', 'CCC', 'DDD', 'EEE', 'FFF', 'GGG', 'HHH', 'III', 'JJJ'] as $i => $code) {
            $rows[] = $this->trafficRow('2026-10-16', 3, $ssp, $dsp, $code, 4, 10 + $i, 5, [10, 10, 10, 10 + $i, 0]);
        }
        $this->insertStatistics($rows);

        $traffic = $this->traffic(Actor::exchange(), 'impressions');

        // USA, DEU, FRA and ten new codes: 13 in all, 8 listed, 5 in Other
        $this->assertCount(8, $traffic['countries']);
        $this->assertSame(5, $traffic['other']['count']);
        $this->assertSame($traffic['total'], array_sum(array_column($traffic['countries'], 'value')) + $traffic['other']['value']);
    }

    public function test_ac_4_a_company_side_counts_only_that_side_and_the_12_month_card_stays_exchange_wide(): void
    {
        $whole = $this->traffic(Actor::exchange());
        $sky = $this->traffic(Actor::exchange(), companyId: $this->companyIds['Sky'], side: 'seller');

        $this->assertSame('seller', $sky['side']);
        $this->assertSame(['requests', 'bids', 'impressions', 'clicks'], array_column($sky['funnel'], 'step'));
        $this->assertSame(['count' => 3600, 'previous' => 1000], $this->steps($sky)['requests']);
        $this->assertEqualsWithDelta(140, $sky['total'], 0.005); // C1 80 + C2 30 + C5 30
        $this->assertEqualsWithDelta(40, $sky['previousTotal'], 0.005);
        $this->assertSame($whole['concentration'], $sky['concentration']);
    }

    public function test_ac_4_a_company_on_both_sides_is_read_one_side_at_a_time(): void
    {
        $asSeller = $this->traffic(Actor::exchange(), companyId: $this->companyIds['BrightBid'], side: 'seller');
        $asBuyer = $this->traffic(Actor::exchange(), companyId: $this->companyIds['BrightBid'], side: 'buyer');

        $this->assertSame(800, $this->steps($asSeller)['requests']['count']); // C4
        $this->assertSame(600, $this->steps($asBuyer)['requests']['count']); // C5
        $this->assertSame('buyer', $asBuyer['side']);
        $this->assertContains('wins', array_column($asBuyer['funnel'], 'step'));
    }

    public function test_ac_4_a_manager_counts_the_rows_of_the_accounts_they_manage_and_keeps_five_steps(): void
    {
        $mia = $this->traffic(Actor::exchange(), managerId: $this->managers['mia']);
        $noor = $this->traffic(Actor::exchange(), managerId: $this->managers['noor']);

        $this->assertSame('exchange', $mia['side']);
        $this->assertSame(['requests', 'bids', 'wins', 'impressions', 'clicks'], array_column($mia['funnel'], 'step'));
        $this->assertSame(3600, $this->steps($mia)['requests']['count']); // Sky: C1, C2, C5
        $this->assertSame(2500, $this->steps($noor)['requests']['count']); // Apex: C1, C3
    }

    public function test_ac_4_a_both_sided_company_with_a_different_manager_per_side_counts_only_the_rows_of_that_manager(): void
    {
        $ids = [];
        foreach (['a' => 'Anna', 'b' => 'Boris'] as $key => $name) {
            $ids[$key] = DB::table('users')->insertGetId(['name' => $name, 'email' => "$key@example.test", 'role' => 'account-manager', 'created_at' => now(), 'updated_at' => now()]);
        }
        DB::table('ssp_companies')->where('id', $this->brightSupply->id)->update(['account_manager_id' => $ids['a']]);
        DB::table('dsp_companies')->where('id', $this->brightDemand->id)->update(['account_manager_id' => $ids['b']]);
        $this->app->make(ClickHouseSchemaService::class)->reloadDictionaries();

        $a = $this->traffic(Actor::exchange(), managerId: $ids['a']);
        $b = $this->traffic(Actor::exchange(), managerId: $ids['b']);

        // A manages the seller account only: C4 (Bright -> Beta) now, P2 before. C5 (Sky -> Bright Demand) is B's.
        $this->assertSame([
            'requests' => ['count' => 800, 'previous' => 400],
            'bids' => ['count' => 300, 'previous' => 200],
            'wins' => ['count' => 100, 'previous' => 100],
            'impressions' => ['count' => 90, 'previous' => 95],
            'clicks' => ['count' => 2, 'previous' => 2],
        ], $this->steps($a));
        $this->assertEqualsWithDelta(40, $a['total'], 0.005);
        $this->assertEqualsWithDelta(25, $a['previousTotal'], 0.005);

        // B manages the buyer account only: C5 now, nothing before.
        $this->assertSame([
            'requests' => ['count' => 600, 'previous' => 0],
            'bids' => ['count' => 200, 'previous' => 0],
            'wins' => ['count' => 100, 'previous' => 0],
            'impressions' => ['count' => 95, 'previous' => 0],
            'clicks' => ['count' => 3, 'previous' => 0],
        ], $this->steps($b));
        $this->assertEqualsWithDelta(30, $b['total'], 0.005);
        $this->assertEqualsWithDelta(0, $b['previousTotal'], 0.005);
    }

    public function test_ac_4_the_12_month_card_ignores_the_company_and_the_manager(): void
    {
        $whole = $this->traffic(Actor::exchange())['concentration'];

        $this->assertSame($whole, $this->traffic(Actor::exchange(), managerId: $this->managers['noor'])['concentration']);
        $this->assertSame($whole, $this->traffic(Actor::exchange(), companyId: $this->companyIds['Apex'], side: 'buyer')['concentration']);
    }

    public function test_ac_20_ac_22_twelve_months_end_with_the_last_month_and_name_the_top_buyers_of_the_last_full_month(): void
    {
        $card = $this->traffic(Actor::exchange())['concentration'];

        $this->assertCount(12, $card['months']);
        $this->assertSame('2025-12', $card['months'][0]['month']);
        $this->assertSame('2026-11', $card['months'][11]['month']);
        $this->assertSame('2026-11', $card['top5BuyersMonth']);
        // November: Beta paid 80, Apex 50; fewer than five buyers hold all of it
        $this->assertSame([['companyId' => $this->companyIds['Beta'], 'name' => 'Beta'], ['companyId' => $this->companyIds['Apex'], 'name' => 'Apex']], $card['top5Buyers']);
        $nov = $card['months'][11];
        $this->assertSame(100.0, $nov['top5BuyerShare']);
        $this->assertSame(100.0, $nov['top5SellerShare']);
        // (50 - 60 + 80 - 40) / 130 of the buyer side
        $this->assertEqualsWithDelta(23.08, $nov['margin'], 0.005);
        // a month with no deals has no money and no share
        $this->assertSame(['month' => '2026-01', 'margin' => 0.0, 'top5BuyerShare' => 0.0, 'top5SellerShare' => 0.0], $card['months'][1]);
    }

    public function test_ac_24_a_partial_month_names_its_days_and_compares_the_same_number_of_days(): void
    {
        $traffic = $this->traffic(Actor::exchange(), from: '2026-12-01', to: '2026-12-31', today: '2026-12-02');

        $this->assertSame(['from' => '2026-12-01', 'to' => '2026-12-02', 'days' => 2], $traffic['partial']);
        $this->assertSame(['from' => '2026-11-01', 'to' => '2026-11-02', 'hasData' => true], $traffic['previousPeriod']);
        $this->assertSame(['count' => 300, 'previous' => 500], $this->steps($traffic)['requests']); // D1 now, C3 on Nov 2
        $this->assertSame([0, 1, 1, 0, 0, 0, 0], $traffic['heatmap']['daysPerWeekday']);
        $this->assertSame('2026-11', $traffic['concentration']['top5BuyersMonth']);
        $this->assertSame('2026-12', $traffic['concentration']['months'][11]['month']);
    }

    public function test_ac_24_a_period_that_ends_today_is_partial_too_and_a_past_one_is_not(): void
    {
        $this->assertSame(3, $this->traffic(Actor::exchange(), from: '2026-12-01', to: '2026-12-03', today: '2026-12-03')['partial']['days']);
        $this->assertNull($this->traffic(Actor::exchange(), from: '2026-09-01', to: '2026-11-30', today: '2026-12-03')['partial']);
    }

    public function test_ac_10_a_seller_with_no_traffic_before_has_no_previous_period_data(): void
    {
        $traffic = $this->traffic(Actor::exchange(), companyId: $this->companyIds['Moon'], side: 'seller');

        $this->assertFalse($traffic['previousPeriod']['hasData']);
        $this->assertSame(['count' => 500, 'previous' => 0], $this->steps($traffic)['requests']);
        $this->assertEqualsWithDelta(0, $traffic['previousTotal'], 0.005);
        $this->assertEqualsWithDelta(-10, $traffic['total'], 0.005);
    }

    public function test_ac_24_a_company_with_no_traffic_gets_zeros_not_an_error(): void
    {
        $traffic = $this->traffic(Actor::exchange(), from: '2026-01-01', to: '2026-01-31', companyId: $this->companyIds['Sky'], side: 'seller');

        $this->assertSame([0, 0, 0, 0], array_column($traffic['funnel'], 'count'));
        $this->assertSame([], $traffic['countries']);
        $this->assertSame([], $traffic['devices']);
        $this->assertNull($traffic['other']);
        $this->assertFalse($traffic['previousPeriod']['hasData']);
        $this->assertEqualsWithDelta(0, $traffic['total'], 0.005);
        $this->assertCount(7, $traffic['heatmap']['values']);
    }

    public function test_ac_26_a_buyer_gets_its_own_traffic_with_wins_and_its_own_spend(): void
    {
        $traffic = $this->traffic(Actor::buyer($this->apex->id, 'Apex Demand', [Persona::Buyer]));

        $this->assertSame('buyer', $traffic['side']);
        $this->assertSame(['requests', 'bids', 'wins', 'impressions', 'clicks'], array_column($traffic['funnel'], 'step'));
        $this->assertSame(['count' => 2500, 'previous' => 1000], $this->steps($traffic)['requests']); // C1 + C3
        $this->assertEqualsWithDelta(250, $traffic['total'], 0.005); // dspSpend 200 + 50
        $this->assertEqualsWithDelta(100, $traffic['previousTotal'], 0.005);
        $this->assertArrayNotHasKey('concentration', $traffic);
    }

    public function test_ac_26_a_seller_gets_four_steps_and_its_own_revenue(): void
    {
        $traffic = $this->traffic(Actor::seller($this->sky->id, 'Sky Supply', [Persona::Seller]));

        $this->assertSame('seller', $traffic['side']);
        $this->assertSame(['requests', 'bids', 'impressions', 'clicks'], array_column($traffic['funnel'], 'step'));
        $this->assertEqualsWithDelta(220, $traffic['total'], 0.005); // sspSpend 120 + 70 + 30
        $this->assertArrayNotHasKey('concentration', $traffic);
    }

    public function test_ac_7_a_company_on_both_sides_gets_seller_first_and_the_other_side_on_request(): void
    {
        foreach ([$this->bothSidedSeller(), $this->bothSidedBuyer()] as $actor) {
            $default = $this->traffic($actor);
            $this->assertSame('seller', $default['side'], 'seller by default, whichever account the actor came in with');
            $this->assertSame(800, $this->steps($default)['requests']['count']);
            $this->assertEqualsWithDelta(40, $default['total'], 0.005); // sspSpend of C4

            $buyer = $this->traffic($actor, side: 'buyer');
            $this->assertSame('buyer', $buyer['side']);
            $this->assertSame(600, $this->steps($buyer)['requests']['count']);
            $this->assertEqualsWithDelta(60, $buyer['total'], 0.005); // dspSpend of C5
        }
    }

    public function test_ac_26_what_a_buyer_or_seller_may_not_send_is_422(): void
    {
        $apex = Actor::buyer($this->apex->id, 'Apex Demand', [Persona::Buyer]);
        $sky = Actor::seller($this->sky->id, 'Sky Supply', [Persona::Seller]);

        $cases = [
            'company' => [$apex, ['companyId' => $this->companyIds['Beta']], 'companyId'],
            'manager' => [$sky, ['managerId' => $this->managers['mia']], 'managerId'],
            'a side a one-sided buyer has' => [$apex, ['side' => 'buyer'], 'side'],
            'the other side of a one-sided seller' => [$sky, ['side' => 'buyer'], 'side'],
        ];
        foreach ($cases as $name => [$actor, $params, $field]) {
            try {
                $this->traffic($actor, ...$params);
                $this->fail("$name must be refused");
            } catch (InvalidReportRequest $e) {
                $this->assertArrayHasKey($field, $e->errors, $name);
            }
        }
    }

    public function test_the_exchange_sends_company_and_side_together_for_a_company_that_has_that_side(): void
    {
        foreach ([
            'company without side' => ['companyId' => $this->companyIds['Sky']],
            'side without company' => ['side' => 'seller'],
            'unknown company' => ['companyId' => 999999, 'side' => 'seller'],
            'a buyer side the company lacks' => ['companyId' => $this->companyIds['Sky'], 'side' => 'buyer'],
        ] as $name => $params) {
            try {
                $this->traffic(Actor::exchange(), ...$params);
                $this->fail("$name must be refused");
            } catch (InvalidReportRequest $e) {
                $this->assertNotSame([], $e->errors, $name);
            }
        }
    }
}

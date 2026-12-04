<?php

declare(strict_types=1);

namespace Tests\Unit\Domain\Reporting;

use DateTimeImmutable;
use Exchange\Domain\Access\Persona;
use Exchange\Domain\Reporting\MetricRegistry;
use Exchange\Domain\Reporting\Traffic;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Traffic charts v2, the rules without a query: AC-8 (steps per side), AC-13 (weekday counts), AC-16 (top 8 and
 * Other), AC-18 (device names), AC-22 (top 5 per month), AC-12 (money per persona).
 */
final class TrafficTest extends TestCase
{
    public function test_ac_8_the_exchange_and_a_buyer_have_five_steps_and_a_seller_has_no_wins(): void
    {
        $five = ['requests', 'bids', 'wins', 'impressions', 'clicks'];

        $this->assertSame($five, Traffic::stepsOf(Traffic::SIDE_EXCHANGE));
        $this->assertSame($five, Traffic::stepsOf(Traffic::SIDE_BUYER));
        $this->assertSame(['requests', 'bids', 'impressions', 'clicks'], Traffic::stepsOf(Traffic::SIDE_SELLER));
    }

    public function test_ac_28_every_step_is_a_registry_metric(): void
    {
        $registry = new MetricRegistry;

        foreach (Traffic::stepsOf(Traffic::SIDE_EXCHANGE) as $step) {
            $this->assertTrue($registry->has($step), $step);
        }
    }

    public function test_ac_12_the_money_metric_follows_the_persona(): void
    {
        $this->assertSame('netProfit', Traffic::moneyMetric(Persona::Exchange));
        $this->assertSame('dspSpend', Traffic::moneyMetric(Persona::Buyer));
        $this->assertSame('sspSpend', Traffic::moneyMetric(Persona::Seller));
    }

    /**
     * @return array<string, array{string, string, list<int>}>
     */
    public static function periods(): array
    {
        return [
            // Sep 1 2026 is a Tuesday: 30 days = 4 weeks + Tue, Wed
            '30 days' => ['2026-09-01', '2026-09-30', [4, 5, 5, 4, 4, 4, 4]],
            // Dec 1 – Dec 5 2026: Tuesday to Saturday
            '5 days' => ['2026-12-01', '2026-12-05', [0, 1, 1, 1, 1, 1, 0]],
            'one day' => ['2026-12-06', '2026-12-06', [0, 0, 0, 0, 0, 0, 1]],
            'a whole week from a Monday' => ['2026-11-30', '2026-12-06', [1, 1, 1, 1, 1, 1, 1]],
            // 90 days = 12 weeks + 6 days (Tue to Sun)
            '90 days' => ['2026-09-01', '2026-11-29', [12, 13, 13, 13, 13, 13, 13]],
        ];
    }

    /**
     * @param  list<int>  $expected
     */
    #[DataProvider('periods')]
    public function test_ac_13_each_weekday_of_a_period_is_counted_monday_first(string $from, string $to, array $expected): void
    {
        $counts = Traffic::daysPerWeekday($from, $to);

        $this->assertSame($expected, $counts);
        $this->assertSame((int) (new DateTimeImmutable($from))->diff(new DateTimeImmutable($to))->days + 1, array_sum($counts));
    }

    public function test_ac_13_a_period_that_ends_before_it_starts_has_no_days(): void
    {
        $this->assertSame([0, 0, 0, 0, 0, 0, 0], Traffic::daysPerWeekday('2026-12-05', '2026-12-01'));
    }

    public function test_ac_16_twelve_countries_fold_into_eight_and_other(): void
    {
        $rows = [];
        foreach (range(1, 12) as $i) {
            $rows['C'.str_pad((string) $i, 2, '0', STR_PAD_LEFT)] = ['value' => $i * 100, 'previous' => $i * 10];
        }

        $folded = Traffic::fold($rows);

        $this->assertSame(['C12', 'C11', 'C10', 'C09', 'C08', 'C07', 'C06', 'C05'], array_column($folded['list'], 'code'));
        // C04..C01: 400 + 300 + 200 + 100, previous 40 + 30 + 20 + 10
        $this->assertSame(['count' => 4, 'value' => 1000, 'previous' => 100], $folded['other']);
        $this->assertSame(array_sum(array_column($rows, 'value')), array_sum(array_column($folded['list'], 'value')) + $folded['other']['value']);
    }

    public function test_ac_16_eight_or_fewer_countries_have_no_other(): void
    {
        $eight = [];
        foreach (range(1, 8) as $i) {
            $eight["C$i"] = ['value' => $i, 'previous' => 0];
        }

        $this->assertNull(Traffic::fold($eight)['other']);
        $this->assertCount(8, Traffic::fold($eight)['list']);
        $this->assertSame(['list' => [], 'other' => null], Traffic::fold([]));
    }

    public function test_ac_16_equal_values_are_ordered_by_code_and_a_code_without_traffic_is_not_listed(): void
    {
        $folded = Traffic::fold([
            'USA' => ['value' => 50, 'previous' => 0],
            'DEU' => ['value' => 50, 'previous' => 5],
            'FRA' => ['value' => 0, 'previous' => 9],
        ]);

        $this->assertSame(['DEU', 'USA'], array_column($folded['list'], 'code'));
    }

    public function test_ac_16_device_codes_are_ordered_by_value_then_code(): void
    {
        $folded = Traffic::fold([4 => ['value' => 10, 'previous' => 0], 2 => ['value' => 10, 'previous' => 0], 3 => ['value' => 30, 'previous' => 0]], PHP_INT_MAX);

        $this->assertSame([3, 2, 4], array_column($folded['list'], 'code'));
    }

    public function test_ac_22_the_five_largest_of_a_month_break_a_tie_by_the_lower_company_id(): void
    {
        $companies = [
            ['id' => 9, 'amount' => 100], ['id' => 3, 'amount' => 100], ['id' => 7, 'amount' => 100],
            ['id' => 5, 'amount' => 100], ['id' => 4, 'amount' => 100], ['id' => 1, 'amount' => 100], ['id' => 2, 'amount' => 600],
        ];

        $this->assertSame([2, 1, 3, 4, 5], array_column(Traffic::largest($companies), 'id'));
        // 600 + 4 × 100 of 1,200
        $this->assertSame(83.33, Traffic::topShare($companies));
    }

    public function test_ac_22_up_to_five_companies_hold_the_whole_side(): void
    {
        $three = [['id' => 1, 'amount' => 70], ['id' => 2, 'amount' => 20], ['id' => 3, 'amount' => 10]];

        $this->assertSame(100.0, Traffic::topShare($three));
        $this->assertSame(100.0, Traffic::topShare([...$three, ['id' => 4, 'amount' => 5], ['id' => 5, 'amount' => 5]]));
        $this->assertSame(0.0, Traffic::topShare([]));
        $this->assertSame(100.0, Traffic::topShare([...$three, ['id' => 6, 'amount' => 0], ['id' => 7, 'amount' => 0], ['id' => 8, 'amount' => 0]]), 'a company without money is not in the month');
    }

    public function test_ac_22_a_company_without_an_id_ranks_after_equal_companies_with_one(): void
    {
        $this->assertSame([4, null], array_column(Traffic::largest([['id' => null, 'amount' => 5], ['id' => 4, 'amount' => 5]], 2), 'id'));
    }

    public function test_ac_22_the_last_full_month_skips_a_month_that_is_still_running(): void
    {
        $today = new DateTimeImmutable('2026-12-03');

        $this->assertSame('2026-11', Traffic::lastFullMonth('2026-11-30', $today));
        $this->assertSame('2026-11', Traffic::lastFullMonth('2026-12-03', $today));
        $this->assertSame('2026-08', Traffic::lastFullMonth('2026-08-17', $today));
        $this->assertSame('2026-11', Traffic::lastFullMonth('2026-12-31', $today));
        $this->assertSame('2026-12', Traffic::lastFullMonth('2026-12-31', new DateTimeImmutable('2027-01-01')));
    }

    public function test_ac_18_device_types_have_the_openrtb_names_and_unknown_codes_a_fallback(): void
    {
        $this->assertSame('Mobile / tablet', Traffic::deviceName(1));
        $this->assertSame('Desktop', Traffic::deviceName(2));
        $this->assertSame('Connected TV', Traffic::deviceName(3));
        $this->assertSame('Phone', Traffic::deviceName(4));
        $this->assertSame('Tablet', Traffic::deviceName(5));
        $this->assertSame('Connected device', Traffic::deviceName(6));
        $this->assertSame('Set-top box', Traffic::deviceName(7));
        $this->assertSame('Other device (0)', Traffic::deviceName(0));
        $this->assertSame('Other device (12)', Traffic::deviceName(12));
        $this->assertSame([1, 2, 3, 4, 5, 6, 7], array_keys(Traffic::deviceNames()));
    }
}

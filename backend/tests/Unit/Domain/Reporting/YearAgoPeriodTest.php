<?php

declare(strict_types=1);

namespace Tests\Unit\Domain\Reporting;

use Exchange\Domain\Reporting\YearAgoPeriod;
use PHPUnit\Framework\TestCase;

/** WYA AC-2, AC-3, AC-4, AC-7: the same calendar dates one year back; Feb 29 never invented; both windows cut to the covered days. */
class YearAgoPeriodTest extends TestCase
{
    public function test_the_same_dates_one_year_back(): void
    {
        $this->assertSame(['from' => '2025-09-01', 'to' => '2025-11-30'], YearAgoPeriod::of('2026-09-01', '2026-11-30'));
        $this->assertSame(['from' => '2025-09-01', 'to' => '2025-11-30'], YearAgoPeriod::of('2026-09-01 00:00:00', '2026-11-30 23:59:59'));
    }

    public function test_a_period_ending_today_is_cut_to_the_same_days(): void
    {
        $this->assertSame(['from' => '2025-12-01', 'to' => '2025-12-03'], YearAgoPeriod::of('2026-12-01', '2026-12-03'));
        $this->assertSame(['from' => '2025-03-10', 'to' => '2025-03-17'], YearAgoPeriod::of('2026-03-10', '2026-03-17'));
    }

    public function test_february_ends_on_the_last_day_of_february(): void
    {
        $this->assertSame(['from' => '2027-02-01', 'to' => '2027-02-28'], YearAgoPeriod::of('2028-02-01', '2028-02-29'));
        $this->assertSame(['from' => '2028-02-01', 'to' => '2028-02-29'], YearAgoPeriod::of('2029-02-01', '2029-02-28'));
    }

    public function test_feb_29_is_not_invented_and_a_leap_day_moves_to_the_28th(): void
    {
        $this->assertSame(['from' => '2026-02-01', 'to' => '2026-02-28'], YearAgoPeriod::of('2027-02-01', '2027-02-28'));
        $this->assertSame(['from' => '2027-02-28', 'to' => '2027-03-05'], YearAgoPeriod::of('2028-02-29', '2028-03-05'));
        // Feb 28 of a leap year is mid-month there: it stays Feb 28.
        $this->assertSame(['from' => '2027-02-10', 'to' => '2027-02-28'], YearAgoPeriod::of('2028-02-10', '2028-02-28'));
    }

    public function test_a_period_over_a_year_long_is_the_same_dates_one_year_back(): void
    {
        $this->assertSame(['from' => '2024-12-15', 'to' => '2025-12-03'], YearAgoPeriod::of('2025-12-15', '2026-12-03'));
    }

    public function test_cut_to_the_covered_days_moves_both_windows(): void
    {
        $baseline = YearAgoPeriod::of('2026-09-01', '2026-11-30');

        $this->assertSame(
            ['period' => ['from' => '2026-10-01', 'to' => '2026-11-30'], 'baseline' => ['from' => '2025-10-01', 'to' => '2025-11-30']],
            YearAgoPeriod::cutTo('2025-10-01', '2026-09-01', '2026-11-30', $baseline),
        );
    }

    public function test_cut_to_a_covered_leap_day_clamps_and_a_cover_from_the_start_changes_nothing(): void
    {
        $baseline = YearAgoPeriod::of('2028-02-01', '2028-03-31');
        $this->assertSame('2027-02-01', $baseline['from']);

        $cut = YearAgoPeriod::cutTo('2027-02-28', '2028-02-01', '2028-03-31', $baseline);
        $this->assertSame('2028-02-28', $cut['period']['from']);

        $whole = YearAgoPeriod::cutTo('2027-02-01', '2028-02-01', '2028-03-31', $baseline);
        $this->assertSame(['from' => '2028-02-01', 'to' => '2028-03-31'], $whole['period']);
        $this->assertSame($baseline, $whole['baseline']);

        $leap = YearAgoPeriod::cutTo('2028-02-29', '2028-02-01', '2029-03-31', YearAgoPeriod::of('2028-02-01', '2029-03-31'));
        $this->assertSame('2029-02-28', $leap['period']['from']);
    }
}

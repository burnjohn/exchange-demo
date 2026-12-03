<?php

namespace Tests\Unit\Domain\Reporting;

use Exchange\Domain\Reporting\PeriodColumns;
use Exchange\Domain\Reporting\PreviousPeriod;
use PHPUnit\Framework\TestCase;

/** RD A5 / A8, WC AC-13: the previous period has the same length; a partial month is cut to the same days. */
class PreviousPeriodTest extends TestCase
{
    public function test_whole_months_compare_with_the_same_number_of_months_before(): void
    {
        $this->assertSame(['from' => '2026-06-01', 'to' => '2026-08-31'], PreviousPeriod::of('2026-09-01', '2026-11-30'));
        $this->assertSame(['from' => '2025-12-01', 'to' => '2026-05-31'], PreviousPeriod::of('2026-06-01', '2026-11-30'));
        $this->assertSame(['from' => '2026-01-01', 'to' => '2026-01-31'], PreviousPeriod::of('2026-02-01', '2026-02-28'));
        $this->assertSame(['from' => '2025-11-01', 'to' => '2025-11-30'], PreviousPeriod::of('2025-12-01', '2025-12-31'));
    }

    public function test_a_period_that_ends_mid_month_is_cut_to_the_same_number_of_days(): void
    {
        $this->assertSame(['from' => '2026-10-01', 'to' => '2026-10-15'], PreviousPeriod::of('2026-11-01', '2026-11-15'));
        // Sep 1 – Dec 3 is 94 days: the previous period starts three months earlier... four, as the period spans four months.
        $this->assertSame(['from' => '2026-05-01', 'to' => '2026-08-02'], PreviousPeriod::of('2026-09-01', '2026-12-03'));
    }

    public function test_any_other_period_compares_with_the_days_right_before_it(): void
    {
        $this->assertSame(['from' => '2026-01-04', 'to' => '2026-01-10'], PreviousPeriod::of('2026-01-11', '2026-01-17'));
        $this->assertSame(['from' => '2026-01-04', 'to' => '2026-01-10'], PreviousPeriod::of('2026-01-11 00:00:00', '2026-01-17 23:59:59'));
    }

    public function test_period_columns_cover_every_month_week_and_day_of_the_window(): void
    {
        $this->assertSame(['2025-12', '2026-01', '2026-02'], PeriodColumns::between('2025-12-31', '2026-02-01', 'month'));
        $this->assertSame(['2026-03', '2026-04'], PeriodColumns::between('2026-01-12', '2026-01-25', 'week'));
        // ISO year at the junction of years: Jan 1 2027 is in week 53 of 2026.
        $this->assertSame(['2026-53'], PeriodColumns::between('2027-01-01', '2027-01-01', 'week'));
        $this->assertSame(['2026-01-30', '2026-01-31', '2026-02-01'], PeriodColumns::between('2026-01-30', '2026-02-01', 'day'));
    }
}

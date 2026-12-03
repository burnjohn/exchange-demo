<?php

namespace Tests\Unit\Domain\Insights;

use Exchange\Domain\Insights\Anomalies;
use PHPUnit\Framework\TestCase;

/** Anomaly insights AC-2.1 - AC-2.6: the window, the rules and the order, without a database. */
class AnomaliesTest extends TestCase
{
    public function test_the_baseline_window_is_the_28_days_up_to_the_day(): void
    {
        $this->assertSame(['from' => '2026-11-05', 'to' => '2026-12-02'], Anomalies::baselineWindow('2026-12-02'));
        $this->assertSame(['from' => '2026-02-02', 'to' => '2026-03-01'], Anomalies::baselineWindow('2026-03-01'));
    }

    public function test_a_drop_past_the_threshold_is_an_anomaly(): void
    {
        $found = Anomalies::evaluate(49.0, array_fill(0, 28, 100.0));

        $this->assertNotNull($found);
        $this->assertSame(Anomalies::DROP, $found['direction']);
        $this->assertSame(100.0, $found['baselineMean']);
        $this->assertSame(-51.0, $found['changePercent']);
    }

    public function test_a_spike_reads_in_percent_of_the_larger_value(): void
    {
        $found = Anomalies::evaluate(300.0, array_fill(0, 28, 100.0));

        $this->assertNotNull($found);
        $this->assertSame(Anomalies::SPIKE, $found['direction']);
        $this->assertSame(66.7, $found['changePercent']);
    }

    public function test_a_small_change_is_not_an_anomaly(): void
    {
        $this->assertNull(Anomalies::evaluate(120.0, array_fill(0, 28, 100.0)));
        $this->assertNull(Anomalies::evaluate(80.0, array_fill(0, 28, 100.0)));
    }

    public function test_days_without_trading_count_as_zero_in_the_mean(): void
    {
        $found = Anomalies::evaluate(10.0, array_fill(0, 14, 100.0));

        $this->assertNotNull($found);
        $this->assertSame(50.0, $found['baselineMean']);
    }

    public function test_a_company_with_fewer_than_seven_trading_days_is_not_evaluated(): void
    {
        $this->assertNull(Anomalies::evaluate(1000.0, array_fill(0, 6, 100.0)));
        $this->assertNotNull(Anomalies::evaluate(1000.0, array_fill(0, 7, 100.0)));
    }

    public function test_the_threshold_can_be_lowered(): void
    {
        $this->assertNull(Anomalies::evaluate(70.0, array_fill(0, 28, 100.0)));
        $this->assertNotNull(Anomalies::evaluate(70.0, array_fill(0, 28, 100.0), 20.0));
    }

    public function test_the_largest_change_comes_first_then_the_name(): void
    {
        $items = Anomalies::order([
            ['name' => 'beta', 'changePercent' => 80.0],
            ['name' => 'Gamma', 'changePercent' => 120.0],
            ['name' => 'Alpha', 'changePercent' => 80.0],
        ]);

        $this->assertSame(['Gamma', 'Alpha', 'beta'], array_column($items, 'name'));
    }
}

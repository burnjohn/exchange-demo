<?php

namespace Tests\Unit\Domain\Reporting;

use Exchange\Domain\Access\Persona;
use Exchange\Domain\Reporting\ReportCatalog;
use Exchange\Domain\Reporting\ReportRequest;
use Exchange\Domain\Reporting\Reports\EndpointPerformanceRows;
use PHPUnit\Framework\TestCase;

/**
 * SPEC-2026-12-03-endpoint-performance-report: idle endpoints, order and the Total row of the endpoint rows.
 */
class EndpointPerformanceRowsTest extends TestCase
{
    /**
     * @return list<array<string, mixed>>
     */
    private function rows(): array
    {
        return [
            ['sspId' => 11, 'sspName' => 'sky_banner_us_1', 'impressions' => 10_000, 'sspSpend' => 40.0, 'dspSpend' => 50.0, 'ctr' => 0.5],
            ['sspId' => 12, 'sspName' => 'sky_video_eu_1', 'impressions' => 100_000, 'sspSpend' => 200.0, 'dspSpend' => 300.0, 'ctr' => 0.5],
            ['sspId' => 13, 'sspName' => 'moon_display_eu_1', 'impressions' => 50_000, 'sspSpend' => 150.0, 'dspSpend' => 200.0, 'ctr' => 0.5],
        ];
    }

    public function test_idle_endpoints_are_dropped(): void
    {
        $rows = [
            ...$this->rows(),
            ['sspId' => 14, 'sspName' => 'idle_eu_1', 'impressions' => 0, 'sspSpend' => 0.0, 'dspSpend' => 0.0, 'ctr' => 0],
            ['sspId' => 15, 'sspName' => 'unpaid_eu_1', 'impressions' => 0, 'sspSpend' => 0.0, 'dspSpend' => 12.0, 'ctr' => 0],
        ];

        $this->assertSame([11, 12, 13, 15], array_column(EndpointPerformanceRows::withoutIdle($rows), 'sspId'));
    }

    public function test_the_default_order_is_the_spend_of_the_side_largest_first(): void
    {
        $this->assertSame([12, 13, 11], array_column(EndpointPerformanceRows::sort($this->rows(), null, 'desc', false), 'sspId'));
    }

    public function test_an_order_field_and_direction_are_applied_with_the_name_as_tie_breaker(): void
    {
        $this->assertSame([11, 13, 12], array_column(EndpointPerformanceRows::sort($this->rows(), 'impressions', 'asc', false), 'sspId'));
        // equal CTR everywhere: the name decides
        $this->assertSame([13, 11, 12], array_column(EndpointPerformanceRows::sort($this->rows(), 'ctr', 'desc', false), 'sspId'));
        $this->assertSame([13, 11, 12], array_column(EndpointPerformanceRows::sort($this->rows(), 'sspName', 'asc', false), 'sspId'));
    }

    public function test_the_total_row_adds_up_counts_and_money(): void
    {
        $total = EndpointPerformanceRows::total($this->rows());

        $this->assertSame(['sspId', 'sspName', 'impressions', 'sspSpend', 'dspSpend', 'ctr'], array_keys((array) $total));
        $this->assertNull($total['sspId']);
        $this->assertSame('Total', $total['sspName']);
        $this->assertSame(160_000.0, $total['impressions']);
        $this->assertSame(390.0, $total['sspSpend']);
        $this->assertSame(550.0, $total['dspSpend']);
    }

    public function test_the_total_of_a_ratio_is_not_a_sum(): void
    {
        $this->assertSame(0.5, EndpointPerformanceRows::total($this->rows())['ctr'] ?? null);
    }

    public function test_no_rows_no_total(): void
    {
        $this->assertNull(EndpointPerformanceRows::total([]));
    }

    public function test_the_report_is_open_to_every_persona_and_refuses_names_outside_it(): void
    {
        $report = (new ReportCatalog)->get('endpoint-performance');

        foreach (Persona::cases() as $persona) {
            $this->assertTrue($report->allowsPersona($persona));
        }
        $request = new ReportRequest('2026-01-01', '2026-01-31', ['sspId', 'dateMonth'], ['impressions', 'netProfit'], dateGroup: 'month');
        $this->assertSame(['dimensions.1', 'metrics.1', 'dateGroup'], array_keys($report->violations($request)));
    }
}

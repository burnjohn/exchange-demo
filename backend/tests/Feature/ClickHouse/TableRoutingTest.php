<?php

namespace Tests\Feature\ClickHouse;

use Carbon\Carbon;
use Exchange\Domain\Reporting\MetricNotAvailable;
use Exchange\Domain\Reporting\StatisticsTable;
use Exchange\Infrastructure\ClickHouse\TableRequest;
use Exchange\Infrastructure\ClickHouse\TableSelector;
use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SettingsDsp;
use Exchange\Infrastructure\Persistence\Models\SettingsSsp;
use Exchange\Infrastructure\Persistence\Models\SspCompany;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\Route;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\Feature\Access\Concerns\SeedsMarket;
use Tests\TestCase;

/**
 * AC8: a metric the selected table cannot produce is answered from a table that can, or rejected with HTTP 422;
 * never a database error (HTTP 500).
 */
class TableRoutingTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;
    use SeedsMarket;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpClickHouse();
    }

    private function request(?string $group, array $columns, array $filters = [], string $from = '2026-01-01', string $to = '2026-01-31'): TableRequest
    {
        return new TableRequest($group, $columns, $filters, Carbon::parse($from), Carbon::parse($to));
    }

    private function select(TableRequest $request): StatisticsTable
    {
        return $this->app->make(TableSelector::class)->select($request)->table;
    }

    public function test_legacy_priority_is_kept_when_the_table_can_answer(): void
    {
        $selector = $this->app->make(TableSelector::class);

        $this->assertSame(StatisticsTable::EndpointHourly, $selector->select($this->request('day', ['date', 'dspSpend', 'impressions']))->table);
        $this->assertSame(StatisticsTable::Monthly, $selector->select($this->request('month', ['dateMonth', 'sspCompanyName', 'dspSpend', 'clicks']))->table);
        $this->assertTrue($selector->select($this->request('month', ['dateMonth', 'sspCompanyName', 'dspSpend', 'clicks']))->resetTimezone);
        $this->assertSame(StatisticsTable::Yearly, $selector->select($this->request('year', ['dateYear', 'sspCompanyName', 'dspSpend', 'clicks']))->table);
        $this->assertSame(StatisticsTable::Platform, $selector->select($this->request('day', ['date', 'sspCompanyName', 'clicks']))->table);
        $this->assertSame(StatisticsTable::ProfitHistory, $selector->select($this->request('history', ['dateMonth', 'sspWorkingAccountManager', 'dspSpend']))->table);
    }

    public function test_a_metric_the_hourly_table_lacks_moves_the_report_to_the_next_capable_table(): void
    {
        // requests is not on the hourly rollup; the raw table has it
        $this->assertSame(StatisticsTable::Platform, $this->select($this->request('day', ['date', 'dspSpend', 'requests'])));
        // requests as a filter counts too
        $this->assertSame(StatisticsTable::Platform, $this->select($this->request('day', ['date', 'dspSpend'], ['requests'])));
    }

    public function test_a_metric_the_monthly_table_lacks_moves_the_report_to_the_raw_table_without_the_utc_reset(): void
    {
        $selection = $this->app->make(TableSelector::class)->select($this->request('month', ['dateMonth', 'sspCompanyName', 'viewability']));

        $this->assertSame(StatisticsTable::Platform, $selection->table);
        $this->assertFalse($selection->resetTimezone);
    }

    public function test_profit_history_without_a_metric_falls_back_when_the_dimensions_survive(): void
    {
        $this->assertSame(StatisticsTable::Platform, $this->select($this->request('history', ['dateMonth', 'sspName', 'dspSpend', 'requests'])));
    }

    public function test_profit_history_without_a_metric_is_rejected_when_the_dimensions_would_be_lost(): void
    {
        $this->expectException(MetricNotAvailable::class);
        $this->select($this->request('history', ['dateMonth', 'sspWorkingAccountManager', 'dspSpend', 'requests']));
    }

    public function test_the_http_layer_answers_422_not_500_for_a_metric_no_table_can_give(): void
    {
        Route::middleware('api')->get('/api/v1/_metric-not-available', function (): never {
            throw MetricNotAvailable::forMetric('requests');
        });

        $response = $this->getJson('/api/v1/_metric-not-available');

        $response->assertStatus(422);
        $this->assertStringContainsString("'requests' is not available", $response->json('message'));
    }

    public function test_the_http_endpoint_answers_200_from_the_raw_table_for_a_metric_the_history_table_lacks(): void
    {
        $ssp = SettingsSsp::factory()->forCompany(SspCompany::factory()->create())->create();
        $dsp = SettingsDsp::factory()->forCompany(DspCompany::factory()->create())->create();
        $this->insertStatistics([['sspId' => $ssp->id, 'dspId' => $dsp->id, 'dspSpend' => 100, 'sspSpend' => 60, 'requests' => 10]]);

        $this->postJson('/api/v1/reports/platform-statistics', [
            'dateFrom' => '2026-01-01',
            'dateTo' => '2026-01-31',
            'dateGroup' => 'history',
            'dimensions' => ['dateMonth', 'sspCompanyName'],
            'metrics' => ['dspSpend', 'requests'],
        ], $this->asExchange())->assertOk();
    }
}

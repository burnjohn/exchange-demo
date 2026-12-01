<?php

namespace Tests\Feature;

use App\Models\DspCompany;
use App\Models\SettingsDsp;
use App\Models\SettingsSsp;
use App\Models\SspCompany;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\TestCase;

class FinancialReportTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;

    private SettingsSsp $sspEndpoint;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpClickHouse();

        $this->sspEndpoint = SettingsSsp::factory()->forCompany(SspCompany::factory()->create())->create();
    }

    public function test_report_groups_metrics_by_company_and_month(): void
    {
        $company = DspCompany::factory()->create(['name' => 'Apex Demand']);
        $endpoint = SettingsDsp::factory()->forCompany($company)->revenueShare(10)->create();

        $this->insertStatistics([
            ['YMD' => '2026-01-15', 'sspId' => $this->sspEndpoint->id, 'dspId' => $endpoint->id, 'dspSpend' => 100, 'sspSpend' => 70],
            ['YMD' => '2026-02-10', 'sspId' => $this->sspEndpoint->id, 'dspId' => $endpoint->id, 'dspSpend' => 200, 'sspSpend' => 150],
        ]);

        $response = $this->postJson(route('finance.financial-report'), $this->getPayload());

        $response->assertOk();
        $rows = $response->json('data');
        $this->assertCount(2, $rows);

        $row = $rows[0];
        $this->assertSame('Apex Demand', $row['dspCompanyName']);
        $this->assertEquals(100, $row['2026-01__dspSpend']);
        $this->assertEquals(70, $row['2026-01__sspSpend']);
        $this->assertEquals(30, $row['2026-01__profit']);
        // Net profit deducts the DSP revenue share: 100 * 0.9 - 70
        $this->assertEquals(20, $row['2026-01__netProfit']);
        $this->assertEquals(50, $row['2026-02__profit']);
        $this->assertEquals(66.67, $row['2026-02__profit_percent']);
        $this->assertEquals(50, $row['2026-02__netProfit_percent']);
        $this->assertEquals(300, $row['dspSpendTotal']);
        $this->assertEquals(80, $row['profitTotal']);
        $this->assertEquals(50, $row['netProfitTotal']);
        $this->assertEquals(150, $row['dspSpendAverage']);
        $this->assertEquals(26.67, $row['marginAverage']);
        $this->assertEquals(100, $row['shareAverage']);

        $total = $rows[1];
        $this->assertSame('Total', $total['dspCompanyName']);
        $this->assertEquals(80, $total['profitTotal']);
    }

    public function test_report_contains_company_attributes_from_dictionaries(): void
    {
        $company = DspCompany::factory()->create([
            'name' => 'BrightBid',
            'status' => 'active',
            'potential' => 'high',
            'country' => 'GBR',
            'integration_date' => '2025-03-20 00:00:00',
        ]);
        $endpoint = SettingsDsp::factory()->forCompany($company)->create();

        $this->insertStatistics([
            ['sspId' => $this->sspEndpoint->id, 'dspId' => $endpoint->id, 'dspSpend' => 100, 'sspSpend' => 70],
        ]);

        $response = $this->postJson(route('finance.financial-report'), $this->getPayload([
            'columns' => ['dateMonth', 'dspCompanyName', 'dspCompanyStatus', 'potentialDsp', 'dspCompanyCountry', 'dspIntegrationDateYMD', 'dspCompanyDateLost', 'sspSpend', 'dspSpend', 'profit', 'netProfit'],
        ]));

        $response->assertOk()
            ->assertJsonPath('data.0.dspCompanyName', 'BrightBid')
            ->assertJsonPath('data.0.dspCompanyStatus', 'active')
            ->assertJsonPath('data.0.potentialDsp', 'high')
            ->assertJsonPath('data.0.dspCompanyCountry', 'GBR')
            ->assertJsonPath('data.0.dspIntegrationDateYMD', '2025-03-20')
            ->assertJsonPath('data.0.dspCompanyDateLost', '-');
    }

    public function test_report_filters_by_company_name(): void
    {
        $apex = SettingsDsp::factory()->forCompany(DspCompany::factory()->create(['name' => 'Apex Demand']))->create();
        $cobalt = SettingsDsp::factory()->forCompany(DspCompany::factory()->create(['name' => 'Cobalt DSP']))->create();

        $this->insertStatistics([
            ['sspId' => $this->sspEndpoint->id, 'dspId' => $apex->id, 'dspSpend' => 100, 'sspSpend' => 70],
            ['sspId' => $this->sspEndpoint->id, 'dspId' => $cobalt->id, 'dspSpend' => 100, 'sspSpend' => 70],
        ]);

        $payload = $this->getPayload();
        $payload['filters'][] = ['field' => 'dspCompanyName', 'operator' => 'IN', 'value' => ['Cobalt DSP']];

        $response = $this->postJson(route('finance.financial-report'), $payload);

        $response->assertOk();
        $this->assertSame(['Cobalt DSP', 'Total'], array_column($response->json('data'), 'dspCompanyName'));
    }

    public function test_report_skips_companies_without_profit(): void
    {
        $profitable = SettingsDsp::factory()->forCompany(DspCompany::factory()->create(['name' => 'Apex Demand']))->create();
        $unprofitable = SettingsDsp::factory()->forCompany(DspCompany::factory()->create(['name' => 'Cobalt DSP']))->create();

        $this->insertStatistics([
            ['sspId' => $this->sspEndpoint->id, 'dspId' => $profitable->id, 'dspSpend' => 100, 'sspSpend' => 70],
            ['sspId' => $this->sspEndpoint->id, 'dspId' => $unprofitable->id, 'dspSpend' => 100, 'sspSpend' => 120],
        ]);

        $response = $this->postJson(route('finance.financial-report'), $this->getPayload());

        $response->assertOk();
        $this->assertSame(['Apex Demand', 'Total'], array_column($response->json('data'), 'dspCompanyName'));
    }

    public function test_report_returns_empty_data_without_statistics(): void
    {
        $response = $this->postJson(route('finance.financial-report'), $this->getPayload());

        $response->assertOk()->assertJsonPath('data', []);
    }

    public function test_report_requires_dates_and_columns(): void
    {
        $response = $this->postJson(route('finance.financial-report'), [
            'dateFrom' => '15.01.2026',
            'filters' => [['field' => 'profit', 'operator' => 'BETWEEN', 'value' => 0]],
        ]);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors(['dateFrom', 'dateTo', 'columns', 'filters.0.operator']);
    }

    public function test_report_can_be_downloaded_as_csv(): void
    {
        $endpoint = SettingsDsp::factory()->forCompany(DspCompany::factory()->create(['name' => 'Apex Demand']))->create();

        $this->insertStatistics([
            ['sspId' => $this->sspEndpoint->id, 'dspId' => $endpoint->id, 'dspSpend' => 100, 'sspSpend' => 70],
        ]);

        $response = $this->postJson(route('finance.financial-report.download'), $this->getPayload());

        $response->assertOk()->assertDownload();
        $this->assertStringContainsString('Apex Demand', $response->baseResponse->getFile()->getContent());
    }

    /**
     * The same request the "Financial Report" page sends for the "by DSP" report grouped by month.
     *
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function getPayload(array $overrides = []): array
    {
        return [
            'dateFrom' => '2026-01-01',
            'dateTo' => '2026-02-28',
            'dateGroup' => 'day',
            'columns' => ['dateMonth', 'dspCompanyName', 'sspSpend', 'dspSpend', 'profit', 'netProfit'],
            'orderField' => 'profitTotal',
            'orderDirection' => 'asc',
            'perPage' => 300000,
            'filters' => [
                ['field' => 'profit', 'operator' => '>', 'value' => 0],
            ],
            ...$overrides,
        ];
    }
}

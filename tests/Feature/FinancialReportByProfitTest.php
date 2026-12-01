<?php

namespace Tests\Feature;

use App\Models\DspCompany;
use App\Models\SettingsDsp;
use App\Models\SettingsSsp;
use App\Models\SspCompany;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\TestCase;

/**
 * "Profit by" tab. It reads the "platform_statistics_profit_history" view, where manager ids
 * are resolved through dictionaries at insert time.
 */
class FinancialReportByProfitTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpClickHouse();
    }

    public function test_report_groups_profit_by_ssp_account_manager(): void
    {
        $manager = User::factory()->accountManager()->create(['name' => 'Olivia Carter']);
        $managedEndpoint = SettingsSsp::factory()->forCompany(SspCompany::factory()->create(['account_manager_id' => $manager->id]))->create();
        $unmanagedEndpoint = SettingsSsp::factory()->forCompany(SspCompany::factory()->create(['account_manager_id' => null]))->create();
        $dspEndpoint = SettingsDsp::factory()->forCompany(DspCompany::factory()->create())->create();

        $this->insertStatistics([
            ['YMD' => '2026-01-05', 'sspId' => $managedEndpoint->id, 'dspId' => $dspEndpoint->id, 'dspSpend' => 100, 'sspSpend' => 60],
            ['YMD' => '2026-01-06', 'sspId' => $managedEndpoint->id, 'dspId' => $dspEndpoint->id, 'dspSpend' => 100, 'sspSpend' => 60],
            ['YMD' => '2026-01-05', 'sspId' => $unmanagedEndpoint->id, 'dspId' => $dspEndpoint->id, 'dspSpend' => 50, 'sspSpend' => 40],
        ]);

        $response = $this->postJson(route('finance.financial-report-by-profit'), [
            'dateFrom' => '2026-01-01',
            'dateTo' => '2026-01-31',
            'columns' => ['dateMonth', 'sspWorkingAccountManager', 'sspSpend', 'dspSpend', 'profit', 'netProfit'],
            'orderField' => 'date',
            'orderDirection' => 'asc',
            'filters' => [['field' => 'profit', 'operator' => '>', 'value' => 0]],
        ]);

        $response->assertOk();
        $rows = collect($response->json('data'))->keyBy('sspWorkingAccountManager');

        $this->assertEquals(80, $rows['Olivia Carter']['profitTotal']);
        $this->assertEquals(10, $rows['n/a']['profitTotal']);
        $this->assertEquals(90, $rows['Total']['profitTotal']);
    }

    public function test_report_filters_by_dsp_sales_manager(): void
    {
        $bizdev = User::factory()->bizdev()->create();
        $sspEndpoint = SettingsSsp::factory()->forCompany(SspCompany::factory()->create())->create();
        $ownEndpoint = SettingsDsp::factory()->forCompany(DspCompany::factory()->create(['name' => 'Apex Demand', 'manager_id' => $bizdev->id]))->create();
        $otherEndpoint = SettingsDsp::factory()->forCompany(DspCompany::factory()->create(['name' => 'Cobalt DSP']))->create();

        $this->insertStatistics([
            ['sspId' => $sspEndpoint->id, 'dspId' => $ownEndpoint->id, 'dspSpend' => 100, 'sspSpend' => 60],
            ['sspId' => $sspEndpoint->id, 'dspId' => $otherEndpoint->id, 'dspSpend' => 100, 'sspSpend' => 60],
        ]);

        $response = $this->postJson(route('finance.financial-report-by-profit'), [
            'dateFrom' => '2026-01-01',
            'dateTo' => '2026-01-31',
            'columns' => ['dateMonth', 'dspWorkingSalesManager', 'dspCompanyName', 'sspSpend', 'dspSpend', 'profit', 'netProfit'],
            'filters' => [
                ['field' => 'profit', 'operator' => '>', 'value' => 0],
                ['field' => 'dspSalesManagerId', 'operator' => '=', 'value' => $bizdev->id],
            ],
        ]);

        $response->assertOk();
        $this->assertSame(['Apex Demand', ''], array_column($response->json('data'), 'dspCompanyName'));
    }
}

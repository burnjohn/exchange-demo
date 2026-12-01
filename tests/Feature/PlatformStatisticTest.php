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
 * Raw statistics endpoint. The "ARPC" tab uses it to calculate the average revenue per company.
 */
class PlatformStatisticTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpClickHouse();
    }

    public function test_arpc_request_counts_unique_companies_per_priority_and_manager(): void
    {
        $manager = User::factory()->accountManager()->create(['name' => 'Liam Brooks']);
        $sspEndpoint = SettingsSsp::factory()->forCompany(SspCompany::factory()->create())->create();
        $apex = SettingsDsp::factory()->forCompany(DspCompany::factory()->create(['potential' => 'high', 'account_manager_id' => $manager->id]))->create();
        $bright = SettingsDsp::factory()->forCompany(DspCompany::factory()->create(['potential' => 'high', 'account_manager_id' => $manager->id]))->create();
        $evergreen = SettingsDsp::factory()->forCompany(DspCompany::factory()->create(['potential' => 'low', 'account_manager_id' => $manager->id]))->create();

        $this->insertStatistics([
            ['sspId' => $sspEndpoint->id, 'dspId' => $apex->id, 'dspSpend' => 300, 'sspSpend' => 200],
            ['sspId' => $sspEndpoint->id, 'dspId' => $bright->id, 'dspSpend' => 100, 'sspSpend' => 50],
            ['sspId' => $sspEndpoint->id, 'dspId' => $evergreen->id, 'dspSpend' => 40, 'sspSpend' => 30],
        ]);

        $response = $this->postJson(route('statistics.platform-statistic'), [
            'dateFrom' => '2026-01-01',
            'dateTo' => '2026-01-31',
            'perPage' => 100000,
            'orderField' => 'dateMonth',
            'columns' => ['dateMonth', 'potential', 'dspSpend', 'uniqueCompaniesCount', 'dspAccountManager', 'dspAccountManagerId'],
            'filters' => [
                ['field' => 'potential', 'operator' => '!=', 'value' => 'null'],
                ['field' => 'dspSpend', 'operator' => '>', 'value' => 0],
            ],
        ]);

        $response->assertOk()->assertJsonPath('total', 2);
        $rows = collect($response->json('data'))->keyBy('potential');

        $this->assertEquals(400, $rows['high']['dspSpend']);
        $this->assertEquals(2, $rows['high']['uniqueCompaniesCount']);
        $this->assertSame('Liam Brooks', $rows['high']['dspAccountManager']);
        $this->assertEquals(1, $rows['low']['uniqueCompaniesCount']);
    }
}

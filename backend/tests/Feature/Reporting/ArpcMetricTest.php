<?php

namespace Tests\Feature\Reporting;

use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SettingsDsp;
use Exchange\Infrastructure\Persistence\Models\SettingsSsp;
use Exchange\Infrastructure\Persistence\Models\SspCompany;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\TestCase;

/**
 * AC7: ARPC is a registry metric, dspSpend / unique buyer companies, computed by the backend and exchange-only.
 */
class ArpcMetricTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;

    public function test_arpc_is_the_spend_per_company_and_equals_the_two_columns_divided(): void
    {
        $this->setUpClickHouse();
        $ssp = SettingsSsp::factory()->forCompany(SspCompany::factory()->create())->create();
        $a = SettingsDsp::factory()->forCompany(DspCompany::factory()->create())->create();
        $b = SettingsDsp::factory()->forCompany(DspCompany::factory()->create())->create();
        $this->insertStatistics([
            ['YMD' => '2026-01-15', 'sspId' => $ssp->id, 'dspId' => $a->id, 'dspSpend' => 100, 'sspSpend' => 70],
            ['YMD' => '2026-01-16', 'sspId' => $ssp->id, 'dspId' => $b->id, 'dspSpend' => 55, 'sspSpend' => 30],
        ]);

        $payload = ['dateFrom' => '2026-01-01', 'dateTo' => '2026-01-31', 'dimensions' => ['dateMonth'], 'metrics' => ['dspSpend', 'uniqueCompaniesCount', 'arpc']];
        $row = $this->postJson('/api/v1/reports/arpc', $payload, ['X-Persona' => 'exchange'])->assertOk()->json('data.0');

        $this->assertSame(2, (int) $row['uniqueCompaniesCount']);
        $this->assertEqualsWithDelta(77.5, (float) $row['arpc'], 0.001);
        $this->assertEqualsWithDelta(round($row['dspSpend'] / $row['uniqueCompaniesCount'], 2), (float) $row['arpc'], 0.001);
    }

    public function test_a_buyer_cannot_ask_for_arpc(): void
    {
        $this->setUpClickHouse();
        $company = DspCompany::factory()->create();
        $payload = ['dateFrom' => '2026-01-01', 'dateTo' => '2026-01-31', 'dimensions' => ['dateMonth'], 'metrics' => ['arpc']];

        $this->postJson('/api/v1/reports/arpc', $payload, ['X-Persona' => 'buyer', 'X-Company-Id' => (string) $company->id])->assertNotFound();
    }
}

<?php

namespace Tests\Feature\Reporting;

use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SettingsDsp;
use Exchange\Infrastructure\Persistence\Models\SettingsSsp;
use Exchange\Infrastructure\Persistence\Models\SspCompany;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\Contract\OpenApiValidator;
use Tests\TestCase;

/**
 * SPEC-2026-12-03-endpoint-performance-report: one row per endpoint with a Total row, for the exchange and for
 * a seller or buyer cabinet (own endpoints only), with a company filter, a name search, an order and an export.
 *
 * Sky Supply sells through two endpoints (video, banner), Moon Supply through one; Apex and Beta buy.
 */
class EndpointPerformanceTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;

    private SspCompany $sky;

    private SspCompany $moon;

    private DspCompany $apex;

    private int $skyCompanyId;

    private SettingsSsp $skyVideo;

    private SettingsSsp $skyBanner;

    private SettingsSsp $moonDisplay;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpClickHouse();

        $this->sky = SspCompany::factory()->create(['name' => 'Sky Supply']);
        $this->moon = SspCompany::factory()->create(['name' => 'Moon Supply']);
        $this->apex = DspCompany::factory()->create(['name' => 'Apex Demand']);
        $beta = DspCompany::factory()->create(['name' => 'Beta Demand']);
        $this->skyCompanyId = $this->companyFor('ssp_companies', $this->sky->id, 'Sky Supply');
        $this->companyFor('ssp_companies', $this->moon->id, 'Moon Supply');
        $this->companyFor('dsp_companies', $this->apex->id, 'Apex Demand');
        $this->companyFor('dsp_companies', $beta->id, 'Beta Demand');

        $this->skyVideo = SettingsSsp::factory()->forCompany($this->sky)->create(['statname' => 'sky_video_eu_1']);
        $this->skyBanner = SettingsSsp::factory()->forCompany($this->sky)->create(['statname' => 'sky_banner_us_1']);
        $this->moonDisplay = SettingsSsp::factory()->forCompany($this->moon)->create(['statname' => 'moon_display_eu_1']);
        $apexEndpoint = SettingsDsp::factory()->forCompany($this->apex)->revenueShare(10)->create(['keyname' => 'apex_rtb_eu_1']);
        $betaEndpoint = SettingsDsp::factory()->forCompany($beta)->revenueShare(10)->create(['keyname' => 'beta_rtb_us_1']);

        $this->insertStatistics([
            ['YMD' => '2026-01-10', 'sspId' => $this->skyVideo->id, 'dspId' => $apexEndpoint->id, 'impressions' => 100_000, 'dspSpend' => 300, 'sspSpend' => 200],
            ['YMD' => '2026-01-12', 'sspId' => $this->skyBanner->id, 'dspId' => $apexEndpoint->id, 'impressions' => 10_000, 'dspSpend' => 50, 'sspSpend' => 40],
            ['YMD' => '2026-01-20', 'sspId' => $this->moonDisplay->id, 'dspId' => $betaEndpoint->id, 'impressions' => 50_000, 'dspSpend' => 200, 'sspSpend' => 150],
        ]);
    }

    public function test_the_exchange_gets_one_row_per_supply_endpoint_ordered_by_seller_spend(): void
    {
        $response = $this->report(['dimensions' => ['sspId', 'sspName'], 'metrics' => ['impressions', 'sspSpend', 'dspSpend', 'profit', 'marginEcpm']]);

        $rows = $response->json('data');
        $this->assertSame(['sky_video_eu_1', 'moon_display_eu_1', 'sky_banner_us_1'], array_column($rows, 'sspName'));
        $this->assertSame(['sspId', 'sspName', 'impressions', 'sspSpend', 'dspSpend', 'profit', 'marginEcpm'], array_keys($rows[0]));
        $this->assertEquals(100_000, $rows[0]['impressions']);
        $this->assertEquals(200, $rows[0]['sspSpend']);
        $this->assertEquals(300, $rows[0]['dspSpend']);
        $this->assertEquals(100, $rows[0]['profit']);
        $this->assertEquals(1.0, $rows[0]['marginEcpm']);
        $this->assertSame(3, $response->json('total'));
    }

    public function test_the_total_row_covers_every_endpoint(): void
    {
        $totals = $this->report([
            'dimensions' => ['sspId', 'sspName'],
            'metrics' => ['impressions', 'sspSpend', 'dspSpend', 'profit', 'marginEcpm'],
            'perPage' => 1,
        ])->json('totals');

        $this->assertSame('Total', $totals['sspName']);
        $this->assertEquals(160_000, $totals['impressions']);
        $this->assertEquals(390, $totals['sspSpend']);
        $this->assertEquals(550, $totals['dspSpend']);
        $this->assertEquals(160, $totals['profit']);
        $this->assertEquals(1.0, $totals['marginEcpm']);
    }

    public function test_demand_endpoints_are_the_other_side_of_the_same_report(): void
    {
        $rows = $this->report(['dimensions' => ['dspId', 'dspName'], 'metrics' => ['impressions', 'dspSpend', 'ecpm']])->json('data');

        $this->assertSame(['apex_rtb_eu_1', 'beta_rtb_us_1'], array_column($rows, 'dspName'));
        $this->assertEquals(350, $rows[0]['dspSpend']);
        $this->assertEquals(3.18, $rows[0]['ecpm']);
    }

    public function test_supply_and_demand_endpoints_cannot_be_mixed(): void
    {
        $this->report(['dimensions' => ['sspName', 'dspName'], 'metrics' => ['impressions']], status: 422)
            ->assertJsonValidationErrors(['dimensions']);
        $this->report(['dimensions' => [], 'metrics' => ['impressions']], status: 422)
            ->assertJsonValidationErrors(['dimensions']);
    }

    public function test_the_company_filter_keeps_the_endpoints_of_that_company(): void
    {
        $rows = $this->report([
            'dimensions' => ['sspId', 'sspName'],
            'metrics' => ['impressions', 'sspSpend'],
            'filters' => [['name' => 'companyId', 'operator' => '=', 'value' => $this->skyCompanyId]],
        ])->json('data');

        $this->assertEqualsCanonicalizing([$this->skyVideo->id, $this->skyBanner->id], array_map('intval', array_column($rows, 'sspId')));
    }

    public function test_the_name_search_matches_a_part_of_the_name_in_any_case(): void
    {
        $rows = $this->report([
            'dimensions' => ['sspId', 'sspName'],
            'metrics' => ['impressions'],
            'filters' => [['name' => 'sspName', 'operator' => 'LIKE', 'value' => 'VIDEO']],
        ])->json('data');

        $this->assertSame(['sky_video_eu_1'], array_column($rows, 'sspName'));
    }

    public function test_the_order_field_and_direction_are_applied(): void
    {
        $rows = $this->report([
            'dimensions' => ['sspId', 'sspName'],
            'metrics' => ['impressions'],
            'orderField' => 'impressions',
            'orderDirection' => 'asc',
        ])->json('data');

        $this->assertSame(['sky_banner_us_1', 'moon_display_eu_1', 'sky_video_eu_1'], array_column($rows, 'sspName'));
    }

    public function test_a_seller_gets_only_their_own_endpoints_and_their_own_columns(): void
    {
        $response = $this->report(
            ['dimensions' => ['sspId', 'sspName'], 'metrics' => ['impressions', 'sspSpend', 'ecpmSsp']],
            $this->asSeller($this->sky),
        );

        $rows = $response->json('data');
        $this->assertSame(['sky_video_eu_1', 'sky_banner_us_1'], array_column($rows, 'sspName'));
        foreach ($rows as $row) {
            $this->assertSame(['sspId', 'sspName', 'impressions', 'sspSpend', 'ecpmSsp'], array_keys($row));
        }
        $this->assertEquals(2.0, $rows[0]['ecpmSsp']);
        $this->assertSame('Total', $response->json('totals.sspName'));
        $this->assertEquals(240, $response->json('totals.sspSpend'));
        $this->assertStringNotContainsString('rofit', (string) $response->getContent());
        $this->assertStringNotContainsString('marginEcpm', (string) $response->getContent());
    }

    public function test_a_seller_cannot_ask_for_the_buyer_side_or_the_exchange_margin(): void
    {
        $seller = $this->asSeller($this->sky);

        foreach (['dspSpend', 'ecpm', 'profit', 'margin', 'marginEcpm'] as $metric) {
            $this->report(['dimensions' => ['sspId', 'sspName'], 'metrics' => ['impressions', $metric]], $seller, 422)
                ->assertJsonValidationErrors(['metrics.1']);
        }
        $this->report(['dimensions' => ['dspId', 'dspName'], 'metrics' => ['impressions']], $seller, 422);
        $this->report([
            'dimensions' => ['sspId', 'sspName'],
            'metrics' => ['impressions'],
            'filters' => [['name' => 'companyId', 'operator' => '=', 'value' => $this->skyCompanyId]],
        ], $seller, 422)->assertJsonValidationErrors(['filters.0.name']);
    }

    public function test_a_buyer_gets_only_their_own_demand_endpoints(): void
    {
        $rows = $this->report(
            ['dimensions' => ['dspId', 'dspName'], 'metrics' => ['impressions', 'dspSpend', 'ecpm']],
            ['X-Persona' => 'buyer', 'X-Company-Id' => (string) $this->apex->id],
        )->json('data');

        $this->assertSame(['apex_rtb_eu_1'], array_column($rows, 'dspName'));
        $this->assertSame(['dspId', 'dspName', 'impressions', 'dspSpend', 'ecpm'], array_keys($rows[0]));
    }

    public function test_the_export_has_the_rows_of_the_screen_and_the_total_row(): void
    {
        $payload = $this->payload(['dimensions' => ['sspId', 'sspName'], 'metrics' => ['impressions', 'sspSpend', 'ecpmSsp']]);
        $headers = $this->asSeller($this->sky);

        $screen = $this->postJson('/api/v1/reports/endpoint-performance', $payload, $headers)->assertOk()->json('data');
        $export = $this->post('/api/v1/reports/endpoint-performance/export', [...$payload, 'format' => 'csv'], [...$headers, 'Accept' => 'text/csv']);
        $export->assertOk();
        $lines = array_map('str_getcsv', array_values(array_filter(explode("\n", (string) $export->getContent()), fn (string $l): bool => $l !== '')));

        $this->assertSame(['sspId', 'sspName', 'impressions', 'sspSpend', 'ecpmSsp'], $lines[0]);
        $this->assertCount(count($screen) + 2, $lines);
        $this->assertSame(array_column($screen, 'sspName'), array_column(array_slice($lines, 1, count($screen)), 1));
        $this->assertSame('Total', end($lines)[1]);
    }

    public function test_the_responses_conform_to_the_contract(): void
    {
        $contract = new OpenApiValidator;
        $responses = [
            $this->report(['dimensions' => ['sspId', 'sspName'], 'metrics' => ['impressions', 'profit', 'marginEcpm']]),
            $this->report(['dimensions' => ['sspId', 'sspName'], 'metrics' => ['impressions', 'sspSpend']], $this->asSeller($this->sky)),
            $this->report(['dimensions' => ['sspName', 'dspName'], 'metrics' => ['impressions']], status: 422),
        ];

        foreach ($responses as $response) {
            $this->assertSame([], $contract->validateResponse('/reports/{name}', 'post', $response->getStatusCode(), $response->json()));
        }
    }

    /**
     * @param  array<string, mixed>  $override
     * @param  array<string, string>  $headers
     */
    private function report(array $override, array $headers = ['X-Persona' => 'exchange'], int $status = 200): TestResponse
    {
        return $this->postJson('/api/v1/reports/endpoint-performance', $this->payload($override), $headers)->assertStatus($status);
    }

    /**
     * @param  array<string, mixed>  $override
     * @return array<string, mixed>
     */
    private function payload(array $override): array
    {
        return ['dateFrom' => '2026-01-01', 'dateTo' => '2026-01-31', 'dimensions' => [], 'metrics' => [], ...$override];
    }

    /**
     * @return array<string, string>
     */
    private function asSeller(SspCompany $company): array
    {
        return ['X-Persona' => 'seller', 'X-Company-Id' => (string) $company->id];
    }

    private function companyFor(string $accounts, int $accountId, string $label): int
    {
        $id = DB::table('companies')->insertGetId(['name' => $label, 'created_at' => now(), 'updated_at' => now()]);
        DB::table($accounts)->where('id', $accountId)->update(['company_id' => $id]);

        return $id;
    }
}

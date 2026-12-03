<?php

namespace Tests\Feature\Reporting;

use Illuminate\Foundation\Testing\DatabaseTruncation;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\Feature\Access\Concerns\SeedsMarket;
use Tests\TestCase;

/**
 * AC11 (EXP-01): the export has exactly the rows and columns of the same request on screen, for every persona.
 * AC14: and nothing the persona may not see.
 */
class ExportMatchesScreenTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;
    use SeedsMarket;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpClickHouse();
        $this->seedMarket();
    }

    /**
     * @return array<string, array{string, string}>
     */
    public static function personas(): array
    {
        return [
            'exchange overview' => ['exchange', 'financial-overview'],
            'buyer overview' => ['buyer', 'financial-overview'],
            'seller overview' => ['seller', 'financial-overview'],
            'exchange profit-by' => ['exchange', 'profit-by'],
            'exchange arpc' => ['exchange', 'arpc'],
            'exchange statistics' => ['exchange', 'platform-statistics'],
            'buyer statistics' => ['buyer', 'platform-statistics'],
            'seller statistics' => ['seller', 'platform-statistics'],
            'exchange by-company' => ['exchange', 'by-company'],
            'buyer by-company' => ['buyer', 'by-company'],
            'seller by-company' => ['seller', 'by-company'],
        ];
    }

    #[DataProvider('personas')]
    public function test_the_export_has_the_rows_of_the_screen(string $persona, string $report): void
    {
        $headers = $this->headers($persona);
        $payload = $this->payload($persona, $report);

        $screen = $this->postJson("/api/v1/reports/$report", $payload, $headers)->assertOk()->json('data');
        $export = $this->post("/api/v1/reports/$report/export", [...$payload, 'format' => 'csv'], [...$headers, 'Accept' => 'text/csv']);
        $export->assertOk();
        $lines = array_map('str_getcsv', array_filter(explode("\n", (string) $export->getContent()), fn (string $l): bool => $l !== ''));

        $this->assertNotEmpty($screen);
        $financialLayout = in_array($report, ['financial-overview', 'profit-by'], true);
        // The financial layout has a group header line and a label line above the rows; the others one heading line.
        $this->assertCount(count($screen) + ($financialLayout ? 2 : 1), $lines);

        $labels = implode('|', $lines[$financialLayout ? 1 : 0]);
        if ($persona !== 'exchange') {
            $this->assertDoesNotMatchRegularExpression('/profit|margin|share|net/i', $labels);
        }
        if (! $financialLayout) {
            $this->assertSame(array_map('strval', array_keys($screen[0])), $lines[0]);
        }
    }

    public function test_exchange_only_reports_cannot_be_exported_by_a_buyer(): void
    {
        $this->post('/api/v1/reports/profit-by/export', $this->payload('exchange', 'profit-by'), [...$this->asBuyer($this->apex), 'Accept' => 'application/json'])
            ->assertNotFound();
    }

    public function test_a_by_company_export_outside_the_cabinet_allow_list_is_422(): void
    {
        $payload = [...$this->payload('buyer', 'by-company'), 'dimensions' => [], 'metrics' => ['dspSpend', 'netProfit'], 'format' => 'csv'];

        $this->postJson('/api/v1/reports/by-company/export', $payload, $this->asBuyer($this->apex))->assertStatus(422);
        $this->postJson('/api/v1/reports/by-company/export', [...$payload, 'metrics' => ['sspSpend']], $this->asSeller($this->sky))->assertOk();
    }

    public function test_an_export_request_outside_the_definition_is_422(): void
    {
        $payload = [...$this->payload('buyer', 'financial-overview'), 'metrics' => ['dspSpend', 'profit']];

        $this->postJson('/api/v1/reports/financial-overview/export', $payload, $this->asBuyer($this->apex))->assertStatus(422);
    }

    /**
     * @return array<string, string>
     */
    private function headers(string $persona): array
    {
        return match ($persona) {
            'buyer' => $this->asBuyer($this->apex),
            'seller' => $this->asSeller($this->sky),
            default => $this->asExchange(),
        };
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(string $persona, string $report): array
    {
        $own = $persona === 'seller' ? ['sspCompanyName', 'sspSpend'] : ['dspCompanyName', 'dspSpend'];
        $base = ['dateFrom' => '2026-01-01', 'dateTo' => '2026-01-31'];

        return match ($report) {
            'by-company' => match ($persona) {
                'exchange' => [...$base, 'dimensions' => ['companyId', 'companyName', 'companySides'], 'metrics' => ['sspSpend', 'dspSpend', 'netBoughtSold', 'netProfit'], 'comparison' => true],
                'buyer' => [...$base, 'dimensions' => ['dateMonth'], 'dateGroup' => 'month', 'metrics' => ['dspSpend', 'impressions', 'ecpmDsp']],
                default => [...$base, 'dimensions' => [], 'metrics' => ['sspSpend', 'impressions', 'ecpmSsp'], 'comparison' => true],
            },
            'arpc' => [...$base, 'dimensions' => ['dateMonth', 'potential', 'dspAccountManager', 'dspAccountManagerId'], 'metrics' => ['dspSpend', 'uniqueCompaniesCount']],
            'profit-by' => [...$base, 'dimensions' => ['dateWeek', 'dspIntegration'], 'metrics' => ['sspSpend', 'dspSpend', 'profit', 'netProfit']],
            'platform-statistics' => [...$base, 'dateGroup' => 'month', 'dimensions' => ['dateMonth', $own[0]], 'metrics' => [$own[1], 'requests']],
            default => $persona === 'exchange'
                ? [...$base, 'dimensions' => ['dateMonth', 'dspCompanyName'], 'metrics' => ['sspSpend', 'dspSpend', 'profit', 'netProfit']]
                : [...$base, 'dimensions' => ['dateMonth', $own[0]], 'metrics' => [$own[1]]],
        };
    }
}

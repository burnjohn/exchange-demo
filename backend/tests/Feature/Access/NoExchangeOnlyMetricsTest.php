<?php

namespace Tests\Feature\Access;

use Exchange\Domain\Reporting\ReportCatalog;
use Exchange\Domain\Reporting\ReportDefinition;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\Feature\Access\Concerns\SeedsMarket;
use Tests\TestCase;

/**
 * AC14: margin stays inside the exchange. A buyer or seller never gets profit, margin, share, the other side's
 * prices, managers, regions or endpoints - not in a response, not asked for, not computed for the totals.
 */
class NoExchangeOnlyMetricsTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;
    use SeedsMarket;

    private const array HIDDEN = ['profit', 'netProfit', 'margin', 'share', 'uniqueCompaniesCount', 'region', 'dspId', 'sspId'];

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpClickHouse();
        $this->seedMarket();
    }

    /**
     * @return array<string, array{string, string}>
     */
    public static function reportsAndPersonas(): array
    {
        $cases = [];
        foreach (['financial-overview', 'platform-statistics'] as $report) {
            foreach (['buyer', 'seller'] as $persona) {
                $cases["$persona $report"] = [$persona, $report];
            }
        }

        return $cases;
    }

    #[DataProvider('reportsAndPersonas')]
    public function test_the_response_has_no_exchange_only_key(string $persona, string $report): void
    {
        $own = $persona === 'buyer' ? ['dspCompanyName', 'dspSpend'] : ['sspCompanyName', 'sspSpend'];
        $payload = $this->overviewPayload([
            'dimensions' => ['dateMonth', $own[0]],
            'metrics' => [$own[1]],
            'dateGroup' => $report === 'platform-statistics' ? 'month' : null,
        ]);

        $response = $this->postJson("/api/v1/reports/$report", $payload, $this->headersFor($persona))->assertOk();

        $keys = $this->allKeys($response->json('data'));
        $this->assertNotEmpty($keys);
        foreach ($keys as $key) {
            $this->assertNotContains(ReportDefinition::baseName($key), self::HIDDEN, "key $key leaked");
        }
        $this->assertStringNotContainsString('rofit', (string) $response->getContent());
    }

    #[DataProvider('reportsAndPersonas')]
    public function test_asking_for_an_exchange_only_metric_is_422(string $persona, string $report): void
    {
        foreach (['profit', 'netProfit', 'margin'] as $metric) {
            if (! in_array($metric, $this->metricsOf($report), true)) {
                continue;
            }
            $this->postJson("/api/v1/reports/$report", $this->overviewPayload(['metrics' => ['dspSpend', $metric]]), $this->headersFor($persona))
                ->assertStatus(422)->assertJsonValidationErrors(['metrics.1']);
        }
    }

    public function test_the_other_sides_prices_are_422(): void
    {
        $this->postJson('/api/v1/reports/financial-overview', $this->overviewPayload(['metrics' => ['sspSpend']]), $this->asBuyer($this->apex))
            ->assertStatus(422)->assertJsonValidationErrors(['metrics.0']);
        $this->postJson('/api/v1/reports/financial-overview', $this->overviewPayload(['dimensions' => ['dateMonth', 'dspCompanyName'], 'metrics' => ['dspSpend']]), $this->asSeller($this->sky))
            ->assertStatus(422);
    }

    public function test_managers_regions_and_endpoints_are_422(): void
    {
        foreach (['dspAccountManager', 'dspSalesManager', 'region', 'potentialDsp'] as $dimension) {
            $this->postJson('/api/v1/reports/financial-overview', $this->overviewPayload(['dimensions' => ['dateMonth', $dimension]]), $this->asBuyer($this->apex))
                ->assertStatus(422)->assertJsonValidationErrors(['dimensions.1']);
        }
        $this->postJson('/api/v1/reports/platform-statistics', $this->overviewPayload(['dimensions' => ['dspId']]), $this->asBuyer($this->apex))
            ->assertStatus(422);
    }

    public function test_the_profit_filter_the_frontend_always_adds_is_422_for_a_buyer(): void
    {
        $payload = $this->overviewPayload(['filters' => [['name' => 'profit', 'operator' => '>', 'value' => 0]]]);

        $this->postJson('/api/v1/reports/financial-overview', $payload, $this->asBuyer($this->apex))
            ->assertStatus(422)->assertJsonValidationErrors(['filters.0.name']);
    }

    public function test_exchange_only_reports_do_not_exist_for_a_buyer_or_seller(): void
    {
        foreach (['profit-by', 'arpc'] as $report) {
            $this->postJson("/api/v1/reports/$report", $this->overviewPayload(), $this->asBuyer($this->apex))->assertNotFound();
            $this->postJson("/api/v1/reports/$report", $this->overviewPayload(), $this->asSeller($this->sky))->assertNotFound();
        }
    }

    /**
     * @return array<string, string>
     */
    private function headersFor(string $persona): array
    {
        return $persona === 'buyer' ? $this->asBuyer($this->apex) : $this->asSeller($this->sky);
    }

    /**
     * @return list<string>
     */
    private function metricsOf(string $report): array
    {
        return (new ReportCatalog)->get($report)->metrics;
    }

    /**
     * @param  array<int, array<string, mixed>>  $rows
     * @return list<string>
     */
    private function allKeys(array $rows): array
    {
        return array_values(array_unique(array_merge(...array_map(fn (array $row): array => array_map('strval', array_keys($row)), $rows ?: [[]]))));
    }
}

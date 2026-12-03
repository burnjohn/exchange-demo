<?php

namespace Tests\Contract;

use Exchange\Application\Reference\GetReference;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\Feature\Access\Concerns\SeedsMarket;
use Tests\TestCase;

/**
 * AC10: every API response in these tests validates against backend/api/openapi.yaml.
 */
class OpenApiResponseTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;
    use SeedsMarket;

    private OpenApiValidator $contract;

    protected function setUp(): void
    {
        parent::setUp();
        $this->contract = new OpenApiValidator;
        $this->setUpClickHouse();
        $this->seedMarket();
    }

    public function test_the_validator_catches_a_body_that_does_not_conform(): void
    {
        $errors = $this->contract->validateResponse('/me', 'get', 200, ['persona' => 'admin', 'capabilities' => 'x']);

        $this->assertNotEmpty($errors);
    }

    public function test_me_for_every_persona(): void
    {
        foreach ([$this->asExchange(), $this->asBuyer($this->apex), $this->asSeller($this->sky)] as $headers) {
            $this->assertConforms('/me', 'get', $this->getJson('/api/v1/me', $headers));
        }
    }

    public function test_me_company_lists_its_sides(): void
    {
        $buyer = $this->getJson('/api/v1/me', $this->asBuyer($this->apex));
        $this->assertConforms('/me', 'get', $buyer);
        $this->assertSame(['buyer'], $buyer->json('company.sides'));

        $seller = $this->getJson('/api/v1/me', $this->asSeller($this->sky));
        $this->assertConforms('/me', 'get', $seller);
        $this->assertSame(['seller'], $seller->json('company.sides'));

        $this->assertNull($this->getJson('/api/v1/me', $this->asExchange())->json('company'));
    }

    public function test_401_has_the_error_shape(): void
    {
        $this->assertConforms('/me', 'get', $this->getJson('/api/v1/me'));
        $this->assertConforms('/reports/{name}', 'post', $this->postJson('/api/v1/reports/arpc', $this->overviewPayload()));
        $this->assertConforms('/reference/{name}', 'get', $this->getJson('/api/v1/reference/countries'));
    }

    /**
     * @return array<string, array{string}>
     */
    public static function reports(): array
    {
        return [['financial-overview'], ['profit-by'], ['arpc'], ['platform-statistics']];
    }

    #[DataProvider('reports')]
    public function test_a_report_page_for_the_exchange(string $report): void
    {
        $payload = match ($report) {
            'arpc' => $this->overviewPayload(['dimensions' => ['dateMonth', 'potential'], 'metrics' => ['dspSpend']]),
            'profit-by' => $this->overviewPayload(['dimensions' => ['dateWeek', 'dspIntegration'], 'metrics' => ['sspSpend', 'dspSpend', 'profit', 'netProfit']]),
            default => $this->overviewPayload(['metrics' => ['sspSpend', 'dspSpend', 'profit', 'netProfit']]),
        };

        $this->assertConforms('/reports/{name}', 'post', $this->postJson("/api/v1/reports/$report", $payload, $this->asExchange()));
    }

    public function test_report_pages_for_a_buyer_and_a_seller(): void
    {
        $this->assertConforms('/reports/{name}', 'post', $this->postJson('/api/v1/reports/financial-overview', $this->overviewPayload(), $this->asBuyer($this->apex)));
        $this->assertConforms('/reports/{name}', 'post', $this->postJson(
            '/api/v1/reports/platform-statistics',
            $this->overviewPayload(['dimensions' => ['dateMonth', 'sspCompanyName'], 'metrics' => ['sspSpend'], 'dateGroup' => 'month']),
            $this->asSeller($this->sky),
        ));
    }

    public function test_report_errors_have_the_documented_shapes(): void
    {
        $this->assertConforms('/reports/{name}', 'post', $this->postJson('/api/v1/reports/financial-overview', $this->overviewPayload(['metrics' => ['requests']]), $this->asExchange()));
        $this->assertConforms('/reports/{name}', 'post', $this->postJson('/api/v1/reports/financial-overview', $this->overviewPayload(['columns' => ['x']]), $this->asExchange()));
        $this->assertConforms('/reports/{name}', 'post', $this->postJson('/api/v1/reports/nothing', $this->overviewPayload(), $this->asExchange()));
    }

    public function test_the_export_content_type_is_documented(): void
    {
        $response = $this->post('/api/v1/reports/financial-overview/export', [...$this->overviewPayload(), 'format' => 'csv'], $this->asBuyer($this->apex));

        $response->assertOk();
        $this->assertSame([], $this->contract->validateResponse('/reports/{name}/export', 'post', 200, (string) $response->getContent(), 'text/csv'));
        $this->assertStringStartsWith('text/csv', (string) $response->headers->get('Content-Type'));
        $this->assertConforms('/reports/{name}/export', 'post', $this->postJson('/api/v1/reports/financial-overview/export', [], $this->asBuyer($this->apex)));
    }

    /**
     * @return array<string, array{string}>
     */
    public static function references(): array
    {
        return array_map(fn (string $name): array => [$name], array_combine(
            GetReference::NAMES,
            GetReference::NAMES,
        ));
    }

    #[DataProvider('references')]
    public function test_every_reference_list_for_the_exchange(string $name): void
    {
        $this->assertConforms('/reference/{name}', 'get', $this->getJson("/api/v1/reference/$name", $this->asExchange()));
    }

    public function test_reference_lists_for_a_buyer(): void
    {
        $own = $this->getJson('/api/v1/reference/dsp-companies', $this->asBuyer($this->apex));
        $this->assertConforms('/reference/{name}', 'get', $own);
        $this->assertSame(['Apex Demand'], array_column($own->json('data'), 'name'));

        $other = $this->getJson('/api/v1/reference/ssp-companies', $this->asBuyer($this->apex));
        $this->assertConforms('/reference/{name}', 'get', $other);
        $this->assertSame([], $other->json('data'));

        $this->assertConforms('/reference/{name}', 'get', $this->getJson('/api/v1/reference/managers', $this->asBuyer($this->apex)));
        $this->assertConforms('/reference/{name}', 'get', $this->getJson('/api/v1/reference/nothing', $this->asBuyer($this->apex)));
    }

    private function assertConforms(string $path, string $method, TestResponse $response): void
    {
        $body = $response->json();
        $this->assertSame(
            [],
            $this->contract->validateResponse($path, $method, $response->getStatusCode(), $body),
            "$method $path answered {$response->getStatusCode()}: ".substr((string) $response->getContent(), 0, 300),
        );
    }
}

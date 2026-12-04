<?php

namespace Tests\Contract;

use Exchange\Application\Reference\GetReference;
use Exchange\Infrastructure\ClickHouse\ClickHouseSchemaService;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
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

    /**
     * @return array<string, array{array<string, mixed>}>
     */
    public static function byCompanyRequests(): array
    {
        $sixMonths = ['dateFrom' => '2025-12-01', 'dateTo' => '2026-01-31', 'dateGroup' => 'month'];

        return [
            'the Total with its comparison' => [['dimensions' => [], 'metrics' => ['dspSpend', 'sspSpend', 'profit', 'margin', 'netProfitDeduction', 'netProfit'], 'comparison' => true]],
            'companies' => [['dimensions' => ['companyId', 'companyName', 'companySides'], 'metrics' => ['sspSpend', 'dspSpend', 'netBoughtSold', 'netProfit'], 'comparison' => true, 'orderField' => 'netProfit']],
            'the 12-month series' => [[...$sixMonths, 'dimensions' => ['dateMonth'], 'metrics' => ['dspSpend', 'netProfit']]],
            'weeks' => [['dimensions' => ['dateWeek'], 'dateGroup' => 'week', 'metrics' => ['netProfit'], 'comparison' => true]],
            'sparklines' => [[...$sixMonths, 'dimensions' => ['companyId', 'dateMonth'], 'metrics' => ['netProfit']]],
            'the sides of a company' => [['dimensions' => ['side'], 'metrics' => ['netProfit'], 'filters' => [['name' => 'companyId', 'operator' => '=', 'value' => 1]]]],
            'endpoints' => [['dimensions' => ['endpointId', 'endpointSide', 'endpointRegion', 'endpointProtocol'], 'metrics' => ['sspSpend', 'dspSpend', 'netProfit'], 'comparison' => true]],
            'counterparts' => [['dimensions' => ['counterpartCompanyId', 'counterpartCompanyName'], 'metrics' => ['dspSpend'], 'filters' => [['name' => 'side', 'operator' => '=', 'value' => 'buyer']]]],
            'loss-making hidden' => [['dimensions' => ['companyId'], 'metrics' => ['netProfit'], 'filters' => [['name' => 'netProfit', 'operator' => '>', 'value' => 0]]]],
        ];
    }

    /**
     * @param  array<string, mixed>  $override
     */
    #[DataProvider('byCompanyRequests')]
    public function test_by_company_pages_for_the_exchange(array $override): void
    {
        $payload = ['dateFrom' => '2026-01-01', 'dateTo' => '2026-01-31', ...$override];

        $response = $this->postJson('/api/v1/reports/by-company', $payload, $this->asExchange());

        $response->assertOk();
        $this->assertConforms('/reports/by-company', 'post', $response);
    }

    public function test_by_company_pages_and_errors_for_the_cabinets(): void
    {
        $payload = ['dateFrom' => '2026-01-01', 'dateTo' => '2026-01-31', 'dimensions' => [], 'metrics' => ['dspSpend', 'impressions', 'ecpmDsp'], 'comparison' => true];

        $this->assertConforms('/reports/by-company', 'post', $this->postJson('/api/v1/reports/by-company', $payload, $this->asBuyer($this->apex))->assertOk());
        $this->assertConforms('/reports/by-company', 'post', $this->postJson('/api/v1/reports/by-company', [...$payload, 'metrics' => ['sspSpend', 'impressions', 'ecpmSsp']], $this->asSeller($this->sky))->assertOk());
        $this->assertConforms('/reports/by-company', 'post', $this->postJson('/api/v1/reports/by-company', [...$payload, 'metrics' => ['netProfit']], $this->asBuyer($this->apex))->assertStatus(422));
        $this->assertConforms('/reports/by-company', 'post', $this->postJson('/api/v1/reports/by-company', $payload));
    }

    public function test_company_changes_for_the_exchange_conforms(): void
    {
        foreach ([['ssp_companies', $this->sky], ['ssp_companies', $this->moon], ['dsp_companies', $this->apex], ['dsp_companies', $this->beta]] as [$table, $account]) {
            $company = DB::table('companies')->insertGetId(['name' => $account->name, 'created_at' => now(), 'updated_at' => now()]);
            DB::table($table)->where('id', $account->id)->update(['company_id' => $company]);
        }
        $body = ['period' => ['from' => '2026-02-01', 'to' => '2026-02-28'], 'compare' => 'previous'];

        // Jan 2026 is the previous period: both market companies stopped (kind `stopped` with its last deal date).
        $response = $this->postJson('/api/v1/reports/company-changes', $body, $this->asExchange());
        $response->assertOk();
        $this->assertConforms('/reports/company-changes', 'post', $response);
        $this->assertContains('stopped', array_column($response->json('items'), 'kind'));
        $this->assertNotEmpty($response->json('items.0.lastDealOn'));

        $this->assertConforms('/reports/company-changes', 'post', $this->postJson('/api/v1/reports/company-changes', [...$body, 'kind' => 'new'], $this->asExchange()));
    }

    public function test_company_changes_errors_have_the_documented_shapes(): void
    {
        $body = ['period' => ['from' => '2026-02-01', 'to' => '2026-02-28']];

        $this->assertConforms('/reports/company-changes', 'post', $this->postJson('/api/v1/reports/company-changes', $body));
        $this->assertConforms('/reports/company-changes', 'post', $this->postJson('/api/v1/reports/company-changes', $body, $this->asBuyer($this->apex))->assertForbidden());
        $this->assertConforms('/reports/company-changes', 'post', $this->postJson('/api/v1/reports/company-changes', [...$body, 'kind' => 'shrank'], $this->asExchange())->assertStatus(422));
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

    /**
     * @param  array<string, string>  $headers
     * @param  array<string, mixed>  $extra
     */
    private function traffic(array $headers, array $extra = []): TestResponse
    {
        $response = $this->postJson('/api/v1/reports/traffic', ['period' => ['from' => '2026-01-01', 'to' => '2026-01-31'], 'measure' => 'money', ...$extra], $headers);

        $response->assertOk();
        $this->assertConforms('/reports/traffic', 'post', $response);

        return $response;
    }

    public function test_traffic_for_the_exchange_with_and_without_a_company(): void
    {
        $this->traffic($this->asExchange());

        $companyId = (int) DB::table('companies')->insertGetId(['name' => 'Sky', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('ssp_companies')->where('id', $this->sky->id)->update(['company_id' => $companyId]);
        $this->app->make(ClickHouseSchemaService::class)->reloadDictionaries();

        $body = $this->traffic($this->asExchange(), ['companyId' => $companyId, 'side' => 'seller'])->json();
        $this->assertSame('seller', $body['side']);
    }

    public function test_traffic_for_a_buyer_and_a_seller(): void
    {
        $this->assertSame('buyer', $this->traffic($this->asBuyer($this->apex))->json('side'));
        $this->assertSame('seller', $this->traffic($this->asSeller($this->sky))->json('side'));
        $this->traffic($this->asBuyer($this->apex), ['measure' => 'impressions']);
    }

    public function test_traffic_for_a_company_on_both_sides(): void
    {
        $companyId = (int) DB::table('companies')->insertGetId(['name' => 'Both', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('ssp_companies')->where('id', $this->sky->id)->update(['company_id' => $companyId]);
        DB::table('dsp_companies')->where('id', $this->apex->id)->update(['company_id' => $companyId]);
        $this->app->make(ClickHouseSchemaService::class)->reloadDictionaries();

        $this->assertSame('seller', $this->traffic($this->asSeller($this->sky))->json('side'));
        $this->assertSame('buyer', $this->traffic($this->asSeller($this->sky), ['side' => 'buyer'])->json('side'));
    }

    public function test_traffic_errors_have_the_documented_shapes(): void
    {
        $period = ['from' => '2026-01-01', 'to' => '2026-01-31'];

        $this->assertConforms('/reports/traffic', 'post', $this->postJson('/api/v1/reports/traffic', ['period' => $period, 'measure' => 'money']));
        $this->assertConforms('/reports/traffic', 'post', $this->postJson('/api/v1/reports/traffic', ['period' => $period, 'measure' => 'money', 'companyId' => 1, 'side' => 'buyer'], $this->asBuyer($this->apex))->assertUnprocessable());
        $this->assertConforms('/reports/traffic', 'post', $this->postJson('/api/v1/reports/traffic', ['measure' => 'x'], $this->asExchange())->assertUnprocessable());
    }

    public function test_the_device_types_list(): void
    {
        foreach ([$this->asExchange(), $this->asBuyer($this->apex), $this->asSeller($this->sky)] as $headers) {
            $response = $this->getJson('/api/v1/reference/device-types', $headers)->assertOk();
            $this->assertConforms('/reference/{name}', 'get', $response);
            $this->assertSame(['code' => 1, 'name' => 'Mobile / tablet'], $response->json('0'));
        }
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

<?php

namespace Tests\Contract;

use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SspCompany;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Testing\TestResponse;
use Symfony\Component\Yaml\Yaml;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\TestCase;

/**
 * AC9: a dimension, metric or filter outside the report's definition is answered with 422, never reaches a query.
 */
class ReportRequestValidationTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpClickHouse();
    }

    public function test_unknown_dimension_is_422(): void
    {
        $this->report(['dimensions' => ['dateMonth', 'sspId']])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['dimensions.1']);
    }

    public function test_client_expression_as_a_dimension_is_422(): void
    {
        $this->report(['dimensions' => ['dateMonth', '1) UNION SELECT (1']])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['dimensions.1']);
    }

    public function test_unknown_metric_is_422(): void
    {
        $this->report(['metrics' => ['dspSpend', 'requests']])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['metrics.1']);
    }

    public function test_unknown_filter_name_is_422(): void
    {
        $this->report(['filters' => [['name' => 'dspId', 'operator' => '=', 'value' => 1]]])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['filters.0.name']);
    }

    public function test_the_legacy_free_form_field_is_422(): void
    {
        $this->report(['filters' => [['field' => 'profit', 'operator' => '>', 'value' => 0]]])
            ->assertStatus(422);
    }

    public function test_the_legacy_columns_list_is_422(): void
    {
        $this->report(['columns' => ['dateMonth', 'dspSpend']])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['columns']);
    }

    public function test_unknown_date_group_is_422(): void
    {
        $this->report(['dateGroup' => 'decade'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['dateGroup']);
    }

    public function test_unknown_operator_is_422(): void
    {
        $this->report(['filters' => [['name' => 'profit', 'operator' => 'LIKE ANY', 'value' => 0]]])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['filters.0.operator']);
    }

    public function test_unknown_report_is_404(): void
    {
        $this->postJson('/api/v1/reports/by-everything', $this->payload(), $this->exchange())->assertNotFound();
    }

    public function test_a_valid_request_is_answered_with_the_paginator_envelope(): void
    {
        $this->report(['filters' => [['name' => 'profit', 'operator' => '>', 'value' => 0]]])
            ->assertOk()
            ->assertJsonStructure(['current_page', 'data', 'per_page', 'total']);
    }

    public function test_by_company_accepts_the_week_date_group(): void
    {
        $this->byCompany(['dimensions' => ['companyId', 'companyName', 'companySides', 'dateWeek'], 'metrics' => ['netProfit'], 'dateGroup' => 'week'])
            ->assertOk()
            ->assertJsonStructure(['current_page', 'data', 'per_page', 'total']);
    }

    public function test_by_company_accepts_its_whole_allow_list(): void
    {
        $this->byCompany([
            'dimensions' => ['companyId', 'companyName', 'companySides'],
            'metrics' => ['sspSpend', 'dspSpend', 'profit', 'netProfit', 'netProfitDeduction', 'margin', 'netBoughtSold'],
            'filters' => [
                ['name' => 'netProfit', 'operator' => '>', 'value' => 0],
                ['name' => 'accountManagerId', 'operator' => '=', 'value' => 1],
            ],
            'comparison' => true,
            'dateFromComparison' => '2025-12-01',
            'dateToComparison' => '2025-12-31',
        ])->assertOk();
    }

    public function test_by_company_unknown_dimension_is_422(): void
    {
        $this->byCompany(['dimensions' => ['companyId', 'dspCompanyName']])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['dimensions.1']);
    }

    public function test_by_company_names_of_the_first_version_are_422(): void
    {
        $this->byCompany(['dimensions' => ['companyId', 'sides']])->assertStatus(422)->assertJsonValidationErrors(['dimensions.1']);
        $this->byCompany(['metrics' => ['sold']])->assertStatus(422)->assertJsonValidationErrors(['metrics.0']);
        $this->byCompany(['metrics' => ['netProfit', 'bought']])->assertStatus(422)->assertJsonValidationErrors(['metrics.1']);
    }

    public function test_by_company_unknown_filter_and_date_group_are_422(): void
    {
        $this->byCompany(['filters' => [['name' => 'profit', 'operator' => '>', 'value' => 0]]])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['filters.0.name']);
        $this->byCompany(['dateGroup' => 'year'])->assertStatus(422)->assertJsonValidationErrors(['dateGroup']);
    }

    public function test_by_company_a_buyer_asking_for_more_than_its_allow_list_is_422(): void
    {
        $buyer = ['X-Persona' => 'buyer', 'X-Company-Id' => (string) DspCompany::factory()->create()->id];

        foreach ([
            ['metrics' => ['dspSpend', 'netProfit']],
            ['metrics' => ['sspSpend']],
            ['metrics' => ['netBoughtSold']],
            ['dimensions' => ['companyId'], 'metrics' => ['dspSpend']],
            ['metrics' => ['dspSpend'], 'filters' => [['name' => 'companyId', 'operator' => '=', 'value' => 1]]],
        ] as $override) {
            $this->byCompany(['dimensions' => [], ...$override], $buyer)->assertStatus(422);
        }
        $this->byCompany(['dimensions' => ['dateMonth'], 'metrics' => ['dspSpend', 'impressions', 'ecpmDsp'], 'dateGroup' => 'month'], $buyer)->assertOk();
    }

    public function test_by_company_a_seller_asking_for_more_than_its_allow_list_is_422(): void
    {
        $seller = ['X-Persona' => 'seller', 'X-Company-Id' => (string) SspCompany::factory()->create()->id];

        foreach ([
            ['metrics' => ['sspSpend', 'profit']],
            ['metrics' => ['dspSpend']],
            ['metrics' => ['ecpmDsp']],
        ] as $override) {
            $this->byCompany(['dimensions' => [], ...$override], $seller)->assertStatus(422);
        }
        $this->byCompany(['dimensions' => [], 'metrics' => ['sspSpend', 'impressions', 'ecpmSsp']], $seller)->assertOk();
    }

    public function test_company_changes_with_a_valid_request_has_the_documented_keys(): void
    {
        $this->companyChanges(['period' => ['from' => '2026-09-01', 'to' => '2026-11-30'], 'compare' => 'previous'])
            ->assertOk()
            ->assertJsonStructure([
                'previousPeriod' => ['from', 'to', 'hasData'],
                'counts' => ['loss', 'stopped', 'dropped', 'new', 'grew'],
                'items',
            ]);
    }

    public function test_company_changes_unknown_kind_compare_and_extra_fields_are_422(): void
    {
        $period = ['from' => '2026-09-01', 'to' => '2026-11-30'];

        $this->companyChanges(['period' => $period, 'kind' => 'shrank'])->assertStatus(422)->assertJsonValidationErrors(['kind']);
        $this->companyChanges(['period' => $period, 'compare' => 'year'])->assertStatus(422)->assertJsonValidationErrors(['compare']);
        $this->companyChanges(['period' => $period, 'filters' => []])->assertStatus(422);
        $this->companyChanges(['period' => ['from' => '01.09.2026', 'to' => '2026-11-30']])->assertStatus(422)->assertJsonValidationErrors(['period.from']);
        $this->companyChanges(['compare' => 'previous'])->assertStatus(422)->assertJsonValidationErrors(['period']);
    }

    public function test_company_changes_is_403_for_a_buyer_and_a_seller(): void
    {
        $body = ['period' => ['from' => '2026-09-01', 'to' => '2026-11-30']];

        $this->companyChanges($body, ['X-Persona' => 'buyer', 'X-Company-Id' => (string) DspCompany::factory()->create()->id])->assertForbidden();
        $this->companyChanges($body, ['X-Persona' => 'seller', 'X-Company-Id' => (string) SspCompany::factory()->create()->id])->assertForbidden();
    }

    /**
     * AC-18, AC-26, AC-27 (shape): the `traffic` report is declared in openapi.yaml before `/reports/{name}`, its
     * request carries only period, measure and the exchange's company, side and manager, and its response
     * keeps concentration optional so that a buyer or seller response can leave the key out.
     */
    public function test_traffic_request_schema(): void
    {
        $doc = Yaml::parseFile(dirname(__DIR__, 2).'/api/openapi.yaml');
        $paths = array_keys($doc['paths']);

        $this->assertContains('/reports/traffic', $paths);
        $this->assertLessThan(array_search('/reports/{name}', $paths, true), array_search('/reports/traffic', $paths, true), 'a concrete path comes before /reports/{name}');
        $operation = $doc['paths']['/reports/traffic']['post'];
        $this->assertSame([200, 401, 422], array_keys($operation['responses']));
        $this->assertSame('#/components/schemas/TrafficRequest', $operation['requestBody']['content']['application/json']['schema']['$ref']);
        $this->assertSame('#/components/schemas/Traffic', $operation['responses'][200]['content']['application/json']['schema']['$ref']);

        $request = $doc['components']['schemas']['TrafficRequest'];
        $this->assertFalse($request['additionalProperties']);
        $this->assertSame(['period', 'measure'], $request['required']);
        $this->assertEqualsCanonicalizing(['period', 'measure', 'companyId', 'side', 'managerId'], array_keys($request['properties']));
        $this->assertSame(['money', 'impressions'], $request['properties']['measure']['enum']);
        $this->assertSame(['buyer', 'seller'], $request['properties']['side']['enum']);

        $response = $doc['components']['schemas']['Traffic'];
        $this->assertNotContains('concentration', $response['required'], 'concentration is absent, not null, for a buyer or seller');
        $this->assertArrayNotHasKey('nullable', $response['properties']['concentration']);
        $this->assertEqualsCanonicalizing(
            ['side', 'period', 'previousPeriod', 'partial', 'funnel', 'heatmap', 'countries', 'other', 'devices', 'total', 'previousTotal', 'concentration'],
            array_keys($response['properties']),
        );
        $this->assertSame(['requests', 'bids', 'wins', 'impressions', 'clicks'], $doc['components']['schemas']['TrafficFunnelStep']['properties']['step']['enum']);
        $this->assertSame(['months', 'top5BuyersMonth', 'top5Buyers'], $response['properties']['concentration']['required']);
        $this->assertSame('integer', $doc['components']['schemas']['TrafficDevice']['properties']['code']['type']);
        $this->assertContains('device-types', $doc['paths']['/reference/{name}']['get']['parameters'][0]['schema']['enum']);
    }

    public function test_traffic_response_without_concentration_conforms_and_a_malformed_one_does_not(): void
    {
        $validator = new OpenApiValidator;
        $heatmap = ['values' => array_fill(0, 7, array_fill(0, 24, 10)), 'daysPerWeekday' => [13, 13, 13, 13, 13, 13, 13]];
        $body = [
            'side' => 'seller',
            'period' => ['from' => '2026-09-01', 'to' => '2026-11-30'],
            'previousPeriod' => ['from' => '2026-06-01', 'to' => '2026-08-31', 'hasData' => false],
            'partial' => null,
            'funnel' => [['step' => 'requests', 'count' => 100, 'previous' => 0], ['step' => 'bids', 'count' => 20, 'previous' => 0]],
            'heatmap' => $heatmap,
            'countries' => [['code' => 'GBR', 'value' => 70, 'previous' => 0]],
            'other' => null,
            'devices' => [['code' => 3, 'value' => 70, 'previous' => 0]],
            'total' => 70,
            'previousTotal' => 0,
        ];

        $this->assertSame([], $validator->validateResponse('/reports/traffic', 'post', 200, $body));
        $this->assertSame([], $validator->validateResponse('/reports/traffic', 'post', 200, $body + ['concentration' => ['months' => [], 'top5BuyersMonth' => '2026-11', 'top5Buyers' => []]]));
        $this->assertNotSame([], $validator->validateResponse('/reports/traffic', 'post', 200, array_diff_key($body, ['previousTotal' => 1])));
        $this->assertNotSame([], $validator->validateResponse('/reports/traffic', 'post', 200, [...$body, 'devices' => [['code' => 'tv', 'value' => 1, 'previous' => 0]]]));
    }

    /**
     * @param  array<string, mixed>  $override
     * @param  array<string, string>|null  $headers
     */
    private function byCompany(array $override, ?array $headers = null): TestResponse
    {
        $payload = [
            'dateFrom' => '2026-01-01',
            'dateTo' => '2026-01-31',
            'dimensions' => ['companyId', 'companyName', 'companySides'],
            'metrics' => ['sspSpend', 'dspSpend', 'netProfit'],
            ...$override,
        ];

        return $this->postJson('/api/v1/reports/by-company', $payload, $headers ?? $this->exchange());
    }

    /**
     * @param  array<string, mixed>  $body
     * @param  array<string, string>|null  $headers
     */
    private function companyChanges(array $body, ?array $headers = null): TestResponse
    {
        return $this->postJson('/api/v1/reports/company-changes', $body, $headers ?? $this->exchange());
    }

    /**
     * @param  array<string, mixed>  $override
     */
    private function report(array $override): TestResponse
    {
        return $this->postJson('/api/v1/reports/financial-overview', [...$this->payload(), ...$override], $this->exchange());
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(): array
    {
        return [
            'dateFrom' => '2026-01-01',
            'dateTo' => '2026-01-31',
            'dimensions' => ['dateMonth', 'dspCompanyName'],
            'metrics' => ['dspSpend', 'profit'],
        ];
    }

    /**
     * @return array<string, string>
     */
    private function exchange(): array
    {
        return ['X-Persona' => 'exchange'];
    }
}

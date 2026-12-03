<?php

namespace Tests\Contract;

use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Testing\TestResponse;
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

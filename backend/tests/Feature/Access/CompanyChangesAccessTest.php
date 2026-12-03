<?php

namespace Tests\Feature\Access;

use Illuminate\Foundation\Testing\DatabaseTruncation;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\Feature\Access\Concerns\SeedsMarket;
use Tests\TestCase;

/**
 * WC AC-14: "What changed" shows other companies' net profit, so it is the exchange's: a buyer or seller gets 403
 * (not 422, not 404), whatever the request says, and the answer carries nothing of any company.
 */
class CompanyChangesAccessTest extends TestCase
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

    public function test_a_buyer_and_a_seller_get_403(): void
    {
        $body = ['period' => ['from' => '2026-01-01', 'to' => '2026-01-31'], 'compare' => 'previous'];

        foreach ([$this->asBuyer($this->apex), $this->asSeller($this->sky)] as $headers) {
            $response = $this->postJson('/api/v1/reports/company-changes', $body, $headers)->assertForbidden();
            $this->assertArrayHasKey('message', $response->json());
            $this->assertArrayNotHasKey('items', $response->json());
        }
    }

    public function test_a_buyer_and_a_seller_get_403_for_the_year_ago_comparison(): void
    {
        $body = ['period' => ['from' => '2026-09-01', 'to' => '2026-11-30'], 'compare' => 'year'];

        foreach ([$this->asBuyer($this->apex), $this->asSeller($this->sky)] as $headers) {
            $response = $this->postJson('/api/v1/reports/company-changes', $body, $headers)->assertForbidden();
            $this->assertArrayNotHasKey('items', $response->json());
            $this->assertArrayNotHasKey('coveredFrom', $response->json());
        }

        // The refusal comes before validation: an invalid baseline is still 403 for them.
        $this->postJson('/api/v1/reports/company-changes', [...$body, 'compare' => 'week'], $this->asBuyer($this->apex))->assertForbidden();
    }

    public function test_it_is_403_even_for_a_request_that_would_be_invalid(): void
    {
        $this->postJson('/api/v1/reports/company-changes', [], $this->asBuyer($this->apex))->assertForbidden();
        $this->postJson('/api/v1/reports/company-changes', ['period' => ['from' => 'x', 'to' => 'y'], 'manager' => 1], $this->asSeller($this->sky))->assertForbidden();
    }

    public function test_nobody_at_all_is_401_and_the_exchange_is_answered(): void
    {
        $body = ['period' => ['from' => '2026-01-01', 'to' => '2026-01-31']];

        $this->postJson('/api/v1/reports/company-changes', $body)->assertUnauthorized();
        $this->postJson('/api/v1/reports/company-changes', $body, $this->asExchange())->assertOk()->assertJsonStructure(['previousPeriod', 'counts', 'items']);
    }

    public function test_the_capability_is_offered_to_the_exchange_only(): void
    {
        $this->assertContains('company-changes', $this->getJson('/api/v1/me', $this->asExchange())->json('capabilities'));
        $this->assertNotContains('company-changes', $this->getJson('/api/v1/me', $this->asBuyer($this->apex))->json('capabilities'));
        $this->assertNotContains('company-changes', $this->getJson('/api/v1/me', $this->asSeller($this->sky))->json('capabilities'));
    }
}

<?php

namespace Tests\Feature\Access;

use Illuminate\Foundation\Testing\DatabaseTruncation;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\Feature\Access\Concerns\SeedsMarket;
use Tests\TestCase;

/**
 * AC12: no actor, no answer.
 */
class ActorRequiredTest extends TestCase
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

    public function test_report_export_and_me_without_an_actor_are_401(): void
    {
        $this->postJson('/api/v1/reports/financial-overview', $this->overviewPayload())->assertUnauthorized();
        $this->postJson('/api/v1/reports/financial-overview/export', $this->overviewPayload())->assertUnauthorized();
        $this->getJson('/api/v1/me')->assertUnauthorized();
    }

    public function test_reference_lists_without_an_actor_are_401(): void
    {
        $this->getJson('/api/v1/reference/dsp-companies')->assertUnauthorized();
        $this->getJson('/api/v1/reference/countries')->assertUnauthorized();
    }

    public function test_an_unknown_persona_is_401(): void
    {
        $this->getJson('/api/v1/me', ['X-Persona' => 'admin'])->assertUnauthorized();
    }

    public function test_a_buyer_without_a_company_is_401(): void
    {
        $this->getJson('/api/v1/me', ['X-Persona' => 'buyer'])->assertUnauthorized();
    }

    public function test_a_buyer_with_an_unknown_company_is_401(): void
    {
        $this->getJson('/api/v1/me', ['X-Persona' => 'buyer', 'X-Company-Id' => '999999'])->assertUnauthorized();
    }

    public function test_a_seller_cannot_act_for_a_buyer_company_id_that_is_not_a_seller(): void
    {
        $this->getJson('/api/v1/me', ['X-Persona' => 'seller', 'X-Company-Id' => 'abc'])->assertUnauthorized();
    }

    public function test_me_describes_the_actor_and_its_capabilities(): void
    {
        $this->getJson('/api/v1/me', $this->asExchange())
            ->assertOk()
            ->assertJsonPath('persona', 'exchange')
            ->assertJsonPath('company', null)
            ->assertJsonPath('personaSwitcherEnabled', true)
            ->assertJsonFragment(['capabilities' => ['financial-overview', 'profit-by', 'arpc', 'platform-statistics', 'by-company', 'endpoint-performance', 'export', 'company-links']]);

        $this->getJson('/api/v1/me', $this->asBuyer($this->apex))
            ->assertOk()
            ->assertJsonPath('company.id', $this->apex->id)
            ->assertJsonPath('company.name', 'Apex Demand')
            ->assertJsonFragment(['capabilities' => ['financial-overview', 'platform-statistics', 'endpoint-performance', 'export']]);
    }
}

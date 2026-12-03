<?php

namespace Tests\Feature\Access;

use Illuminate\Foundation\Testing\DatabaseTruncation;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\Feature\Access\Concerns\SeedsMarket;
use Tests\TestCase;

/**
 * Reference lists are scoped by the actor: own company only, no managers, no other side.
 */
class ReferenceScopeTest extends TestCase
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

    public function test_the_exchange_sees_all_companies(): void
    {
        $names = array_column($this->getJson('/api/v1/reference/dsp-companies', $this->asExchange())->assertOk()->json('data'), 'name');

        $this->assertSame(['Apex Demand', 'Beta Demand'], $names);
    }

    public function test_a_buyer_sees_only_their_company_and_no_sellers(): void
    {
        $this->assertSame(['Apex Demand'], array_column($this->getJson('/api/v1/reference/dsp-companies', $this->asBuyer($this->apex))->json('data'), 'name'));
        $this->assertSame([], $this->getJson('/api/v1/reference/ssp-companies', $this->asBuyer($this->apex))->assertOk()->json('data'));
        $this->getJson('/api/v1/reference/ssp-integration-types', $this->asBuyer($this->apex))->assertStatus(422);
    }

    public function test_a_buyer_and_a_seller_get_only_id_name_and_full_name(): void
    {
        $buyer = $this->getJson('/api/v1/reference/dsp-companies', $this->asBuyer($this->apex))->assertOk()->json('data.0');
        $seller = $this->getJson('/api/v1/reference/ssp-companies', $this->asSeller($this->sky))->assertOk()->json('data.0');

        foreach ([$buyer, $seller] as $company) {
            $this->assertSame([], array_diff(array_keys($company), ['id', 'name', 'fullName']));
            $this->assertArrayHasKey('id', $company);
            foreach (['account_manager_id', 'manager_id', 'potential', 'status', 'accountManager'] as $key) {
                $this->assertArrayNotHasKey($key, $company);
            }
        }
    }

    public function test_a_seller_sees_only_their_company(): void
    {
        $this->assertSame(['Sky Supply'], array_column($this->getJson('/api/v1/reference/ssp-companies', $this->asSeller($this->sky))->json('data'), 'name'));
    }

    public function test_managers_and_priority_classes_are_exchange_only(): void
    {
        foreach (['managers', 'company-potentials'] as $name) {
            $this->getJson("/api/v1/reference/$name", $this->asBuyer($this->apex))->assertStatus(422);
            $this->getJson("/api/v1/reference/$name", $this->asSeller($this->sky))->assertStatus(422);
            $this->getJson("/api/v1/reference/$name", $this->asExchange())->assertOk();
        }
    }

    public function test_an_unknown_list_is_404(): void
    {
        $this->getJson('/api/v1/reference/nothing', $this->asExchange())->assertNotFound();
    }

    public function test_the_countries_are_a_list_of_code_and_name(): void
    {
        $this->getJson('/api/v1/reference/countries', $this->asBuyer($this->apex))
            ->assertOk()
            ->assertJsonFragment(['code' => 'AFG', 'name' => 'Afghanistan']);
    }

    public function test_device_types_for_every_persona(): void
    {
        foreach ([$this->asExchange(), $this->asBuyer($this->apex), $this->asSeller($this->sky)] as $headers) {
            $list = $this->getJson('/api/v1/reference/device-types', $headers)->assertOk()->json();

            $this->assertCount(7, $list);
            $this->assertSame(['code' => 2, 'name' => 'Desktop'], $list[1]);
        }
    }
}

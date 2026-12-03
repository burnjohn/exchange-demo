<?php

namespace Tests\Feature\Access;

use Illuminate\Foundation\Testing\DatabaseTruncation;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\Feature\Access\Concerns\SeedsMarket;
use Tests\TestCase;

/**
 * AC13: a buyer or seller gets their own company, whatever the filters say.
 */
class CompanyScopeTest extends TestCase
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

    public function test_the_exchange_sees_every_company(): void
    {
        $rows = $this->postJson('/api/v1/reports/financial-overview', $this->overviewPayload(), $this->asExchange())
            ->assertOk()->json('data');

        $this->assertEqualsCanonicalizing(['Apex Demand', 'Beta Demand'], $this->companies($rows, 'dspCompanyName'));
    }

    public function test_a_buyer_gets_only_their_own_company(): void
    {
        $rows = $this->postJson('/api/v1/reports/financial-overview', $this->overviewPayload(), $this->asBuyer($this->apex))
            ->assertOk()->json('data');

        $this->assertSame(['Apex Demand'], $this->companies($rows, 'dspCompanyName'));
        $this->assertEquals(100, $rows[0]['2026-01__dspSpend']);
    }

    public function test_a_buyer_filtering_for_another_company_still_gets_only_their_own(): void
    {
        $payload = $this->overviewPayload(['filters' => [['name' => 'dspCompanyName', 'operator' => 'IN', 'value' => ['Beta Demand']]]]);

        $rows = $this->postJson('/api/v1/reports/financial-overview', $payload, $this->asBuyer($this->apex))
            ->assertOk()->json('data');

        $this->assertSame(['Apex Demand'], $this->companies($rows, 'dspCompanyName'));
    }

    public function test_a_seller_gets_only_their_own_company(): void
    {
        $payload = $this->overviewPayload([
            'dimensions' => ['dateMonth', 'sspCompanyName'],
            'metrics' => ['sspSpend'],
            'filters' => [['name' => 'sspCompanyName', 'operator' => '=', 'value' => 'Moon Supply']],
        ]);

        $rows = $this->postJson('/api/v1/reports/financial-overview', $payload, $this->asSeller($this->sky))
            ->assertOk()->json('data');

        $this->assertSame(['Sky Supply'], $this->companies($rows, 'sspCompanyName'));
        $this->assertEquals(70, $rows[0]['2026-01__sspSpend']);
    }

    public function test_platform_statistics_is_scoped_too(): void
    {
        $payload = $this->overviewPayload(['metrics' => ['dspSpend', 'requests'], 'dateGroup' => 'month']);

        $rows = $this->postJson('/api/v1/reports/platform-statistics', $payload, $this->asBuyer($this->beta))
            ->assertOk()->json('data');

        $this->assertSame(['Beta Demand'], $this->companies($rows, 'dspCompanyName'));
    }

    /**
     * Company names of the rows, without the Total row the financial report appends.
     *
     * @param  array<int, array<string, mixed>>  $rows
     * @return list<mixed>
     */
    private function companies(array $rows, string $key): array
    {
        return array_values(array_filter(array_column($rows, $key), fn ($name): bool => $name !== 'Total'));
    }
}

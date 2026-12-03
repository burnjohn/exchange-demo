<?php

namespace Tests\Feature\Access;

use Exchange\Infrastructure\ClickHouse\ClickHouseSchemaService;
use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\Feature\Access\Concerns\SeedsMarket;
use Tests\TestCase;

/**
 * RD AC-20, AC-21, AC-25, AC-31, AC-26: the cabinets run by-company as the actor's own company. Anything outside
 * the persona's allow-list is 422, never stripped, and no withheld key is in a response or an export.
 *
 * Sky (seller) and Apex (buyer) are one company, so that company trades on both sides; Moon only sells, Beta only buys.
 */
class ByCompanyCabinetAccessTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;
    use SeedsMarket;

    /** What a cabinet never sees (ui/src/api/contract.js WITHHELD_FROM): margin, profit and the other side. */
    private const array WITHHELD = ['profit', 'netProfit', 'netProfitDeduction', 'margin', 'companyId', 'companyName', 'companySides', 'side', 'endpointId', 'counterpartCompanyId'];

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpClickHouse();
        $this->seedMarket();
        $company = DB::table('companies')->insertGetId(['name' => 'Sky Apex', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('ssp_companies')->where('id', $this->sky->id)->update(['company_id' => $company]);
        DB::table('dsp_companies')->where('id', $this->apex->id)->update(['company_id' => $company]);
        $this->app->make(ClickHouseSchemaService::class)->reloadDictionaries();
    }

    public function test_a_buyer_reads_its_own_spend_impressions_and_cpm_and_nothing_of_other_companies(): void
    {
        $row = $this->cabinet('buyer', ['metrics' => ['dspSpend', 'impressions', 'ecpmDsp'], 'comparison' => true])->assertOk()->json('data.0');

        $this->assertSame(['dspSpend', 'impressions', 'ecpmDsp', 'dspSpendComparison', 'impressionsComparison', 'ecpmDspComparison'], array_keys($row));
        $this->assertEquals(100, $row['dspSpend']); // Apex only: Beta's 200 is not in it
        $this->assertEquals(1000, $row['impressions']);
        $this->assertEquals(100, $row['ecpmDsp']);
        $this->assertEquals(0, $row['dspSpendComparison']);
        $this->assertNull($row['ecpmDspComparison']);
    }

    public function test_a_seller_reads_its_own_payout_by_month(): void
    {
        $row = $this->cabinet('seller', ['dimensions' => ['dateMonth'], 'dateGroup' => 'month', 'dateFrom' => '2025-12-01', 'metrics' => ['sspSpend', 'impressions', 'ecpmSsp']], $this->sky->id)->assertOk()->json('data.0');

        $this->assertEquals(70, $row['2026-01__sspSpend']);
        $this->assertEquals(0, $row['2025-12__sspSpend']);
        $this->assertNull($row['2025-12__ecpmSsp']);
        $this->assertEquals(70.0, $row['2026-01__ecpmSsp']);
        $this->assertSame([], array_values(array_filter(array_keys($row), fn (string $k): bool => str_contains($k, 'dspSpend'))));
    }

    /**
     * @return array<string, array{string, array<string, mixed>}>
     */
    public static function refused(): array
    {
        return [
            'a buyer asking for profit' => ['buyer', ['metrics' => ['dspSpend', 'netProfit']]],
            'a buyer asking for margin' => ['buyer', ['metrics' => ['margin']]],
            'a buyer asking for the seller side' => ['buyer', ['metrics' => ['sspSpend']]],
            'a buyer asking for companies' => ['buyer', ['dimensions' => ['companyId'], 'metrics' => ['dspSpend']]],
            'a buyer asking for another company by id' => ['buyer', ['metrics' => ['dspSpend'], 'filters' => [['name' => 'companyId', 'operator' => '=', 'value' => 1]]]],
            'a buyer asking for managers' => ['buyer', ['metrics' => ['dspSpend'], 'filters' => [['name' => 'accountManagerId', 'operator' => '=', 'value' => 1]]]],
            'a buyer asking for endpoints' => ['buyer', ['dimensions' => ['endpointId'], 'metrics' => ['dspSpend']]],
            'a buyer asking for counterparts' => ['buyer', ['dimensions' => ['counterpartCompanyName'], 'metrics' => ['dspSpend']]],
            'a buyer asking for weeks' => ['buyer', ['dimensions' => ['dateWeek'], 'dateGroup' => 'week', 'metrics' => ['dspSpend']]],
            'a seller asking for the buyer side' => ['seller', ['metrics' => ['dspSpend']]],
            'a seller asking for the buyer CPM' => ['seller', ['metrics' => ['ecpmDsp']]],
            'a seller asking for deduction' => ['seller', ['metrics' => ['netProfitDeduction']]],
            'a seller asking for the loss-making filter' => ['seller', ['metrics' => ['sspSpend'], 'filters' => [['name' => 'netProfit', 'operator' => '>', 'value' => 0]]]],
            'the first-version names' => ['seller', ['metrics' => ['sold']]],
        ];
    }

    /**
     * @param  array<string, mixed>  $override
     */
    #[DataProvider('refused')]
    public function test_anything_outside_the_allow_list_is_422_and_never_stripped(string $persona, array $override): void
    {
        $this->cabinet($persona, $override)->assertStatus(422);
    }

    public function test_a_company_on_both_sides_reads_its_own_sold_minus_bought_as_buyer_or_seller(): void
    {
        $asBuyer = $this->cabinet('buyer', ['metrics' => ['netBoughtSold'], 'comparison' => true])->assertOk()->json('data.0');
        $asSeller = $this->cabinet('seller', ['metrics' => ['netBoughtSold']], $this->sky->id)->assertOk()->json('data.0');
        $months = $this->cabinet('buyer', ['dimensions' => ['dateMonth'], 'dateGroup' => 'month', 'metrics' => ['netBoughtSold']])->assertOk()->json('data.0');

        $this->assertSame(['netBoughtSold', 'netBoughtSoldComparison'], array_keys($asBuyer));
        $this->assertEquals(100 - 70, $asBuyer['netBoughtSold']);
        $this->assertEquals(0, $asBuyer['netBoughtSoldComparison']);
        $this->assertEquals(100 - 70, $asSeller['netBoughtSold']);
        $this->assertEquals(['2026-01__netBoughtSold' => 30], $months);
    }

    public function test_a_company_on_one_side_only_may_not_ask_sold_minus_bought(): void
    {
        $this->postJson('/api/v1/reports/by-company', $this->payload(['metrics' => ['netBoughtSold']]), $this->asBuyer($this->beta))->assertStatus(422);
        $this->postJson('/api/v1/reports/by-company', $this->payload(['metrics' => ['netBoughtSold']]), $this->asSeller($this->moon))->assertStatus(422);
    }

    public function test_the_company_comes_from_the_actor_not_the_request(): void
    {
        $beta = $this->postJson('/api/v1/reports/by-company', $this->payload(['metrics' => ['dspSpend']]), $this->asBuyer($this->beta))->assertOk()->json('data.0');
        $apex = $this->postJson('/api/v1/reports/by-company', $this->payload(['metrics' => ['dspSpend']]), $this->asBuyer($this->apex))->assertOk()->json('data.0');

        $this->assertEquals(200, $beta['dspSpend']);
        $this->assertEquals(100, $apex['dspSpend']);
    }

    /**
     * @param  array<string, mixed>  $override
     */
    #[DataProvider('cabinets')]
    public function test_no_withheld_key_is_in_a_response_or_an_export(string $persona, array $metrics): void
    {
        $headers = $this->headers($persona);
        foreach ([[], ['dimensions' => ['dateMonth'], 'dateGroup' => 'month']] as $shape) {
            $payload = $this->payload([...$shape, 'metrics' => $metrics, 'comparison' => true]);
            $row = $this->postJson('/api/v1/reports/by-company', $payload, $headers)->assertOk()->json('data.0');
            $export = $this->post('/api/v1/reports/by-company/export', [...$payload, 'format' => 'csv'], [...$headers, 'Accept' => 'text/csv'])->assertOk();

            $headerLine = (array) str_getcsv(explode("\n", (string) $export->getContent())[0]);
            $this->assertSame(array_keys($row), $headerLine, 'the export has the columns of the screen');
            foreach (self::WITHHELD as $key) {
                foreach ([...array_keys($row), ...$headerLine] as $actual) {
                    $this->assertNotSame($key, preg_replace('/^.*__|Comparison$/', '', (string) $actual), "$key reached a $persona cabinet");
                }
            }
        }
    }

    /**
     * @return array<string, array{string, list<string>}>
     */
    public static function cabinets(): array
    {
        return [
            'buyer' => ['buyer', ['dspSpend', 'impressions', 'ecpmDsp']],
            'seller' => ['seller', ['sspSpend', 'impressions', 'ecpmSsp']],
        ];
    }

    public function test_me_lists_the_sides_of_the_company(): void
    {
        $this->getJson('/api/v1/me', $this->asBuyer($this->apex))->assertOk()->assertJsonPath('company.sides', ['buyer', 'seller']);
        $this->getJson('/api/v1/me', $this->asSeller($this->sky))->assertOk()->assertJsonPath('company.sides', ['buyer', 'seller']);
        $this->getJson('/api/v1/me', $this->asBuyer($this->beta))->assertOk()->assertJsonPath('company.sides', ['buyer']);
        $this->getJson('/api/v1/me', $this->asSeller($this->moon))->assertOk()->assertJsonPath('company.sides', ['seller']);
        $this->assertNull($this->getJson('/api/v1/me', $this->asExchange())->json('company'));
    }

    public function test_a_pass_through_account_has_no_cabinet(): void
    {
        $account = DspCompany::factory()->create(['id' => 7504, 'name' => 'Pass-through demand']);

        $this->getJson('/api/v1/me', $this->asBuyer($account))->assertUnauthorized();
        $this->postJson('/api/v1/reports/by-company', $this->payload(['metrics' => ['dspSpend']]), $this->asBuyer($account))->assertUnauthorized();
    }

    /**
     * @param  array<string, mixed>  $override
     * @return TestResponse<JsonResponse>
     */
    private function cabinet(string $persona, array $override, ?int $company = null)
    {
        $headers = $persona === 'seller'
            ? ['X-Persona' => 'seller', 'X-Company-Id' => (string) ($company ?? $this->moon->id)]
            : ['X-Persona' => 'buyer', 'X-Company-Id' => (string) ($company ?? $this->apex->id)];

        return $this->postJson('/api/v1/reports/by-company', $this->payload($override), $headers);
    }

    /**
     * @return array<string, string>
     */
    private function headers(string $persona): array
    {
        return $persona === 'seller' ? $this->asSeller($this->sky) : $this->asBuyer($this->apex);
    }

    /**
     * @param  array<string, mixed>  $override
     * @return array<string, mixed>
     */
    private function payload(array $override): array
    {
        return ['dateFrom' => '2026-01-01', 'dateTo' => '2026-01-31', 'dimensions' => [], 'metrics' => ['dspSpend'], ...$override];
    }
}

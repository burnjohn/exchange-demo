<?php

namespace Tests\Feature\Company;

use Exchange\Application\Company\RenameCompany;
use Exchange\Domain\Access\Actor;
use Exchange\Infrastructure\ClickHouse\ClickHouseSchemaService;
use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SettingsDsp;
use Exchange\Infrastructure\Persistence\Models\SettingsSsp;
use Exchange\Infrastructure\Persistence\Models\SspCompany;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\Feature\Access\Concerns\SeedsMarket;
use Tests\TestCase;

/**
 * AC20/AC21 (DEMO-AC-4): one row per company, a missing side is null, and the rows reconcile with what sellers
 * were paid and what buyers spent over the same period.
 */
class ByCompanyReconciliationTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;
    use SeedsMarket;

    private int $linked;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpClickHouse();
        $this->seedMarket();
        // Sky (seller) and Apex (buyer) are one company; Moon only sells, Beta only buys.
        $this->linked = $this->company('Sky Apex', [['ssp_companies', $this->sky->id], ['dsp_companies', $this->apex->id]]);
        $this->company('Moon Supply', [['ssp_companies', $this->moon->id]]);
        $this->company('Beta Demand', [['dsp_companies', $this->beta->id]]);
        $this->app->make(ClickHouseSchemaService::class)->reloadDictionaries();
    }

    public function test_one_row_per_company_and_a_missing_side_is_null(): void
    {
        $rows = $this->rows();

        $this->assertCount(3, $rows);
        $byName = array_column($rows, null, 'companyName');
        $this->assertSame($this->linked, $byName['Sky Apex']['companyId']);
        $this->assertSame('buyer,seller', $byName['Sky Apex']['companySides']);
        $this->assertEquals(70, $byName['Sky Apex']['sspSpend']);
        $this->assertEquals(100, $byName['Sky Apex']['dspSpend']);
        $this->assertSame('seller', $byName['Moon Supply']['companySides']);
        $this->assertEquals(150, $byName['Moon Supply']['sspSpend']);
        $this->assertNull($byName['Moon Supply']['dspSpend']);
        $this->assertSame('buyer', $byName['Beta Demand']['companySides']);
        $this->assertNull($byName['Beta Demand']['sspSpend']);
        $this->assertEquals(200, $byName['Beta Demand']['dspSpend']);
    }

    public function test_sold_and_bought_reconcile_with_seller_payout_and_buyer_spend(): void
    {
        $rows = $this->rows();

        $payout = 0.0;
        foreach ([$this->sky, $this->moon] as $seller) {
            $payout += $this->sum('platform-statistics', $this->asSeller($seller), ['dateMonth', 'sspCompanyName'], 'sspSpend');
        }
        $spend = 0.0;
        foreach ([$this->apex, $this->beta] as $buyer) {
            $spend += $this->sum('platform-statistics', $this->asBuyer($buyer), ['dateMonth', 'dspCompanyName'], 'dspSpend');
        }

        $this->assertEquals(220, $payout);
        $this->assertEquals(300, $spend);
        $this->assertEqualsWithDelta($payout, array_sum(array_column($rows, 'sspSpend')), 0.005);
        $this->assertEqualsWithDelta($spend, array_sum(array_column($rows, 'dspSpend')), 0.005);
    }

    public function test_an_account_without_a_company_still_reconciles_as_a_row_of_its_own(): void
    {
        $orphan = SspCompany::factory()->create(['name' => 'Orphan Supply']);
        $endpoint = SettingsSsp::factory()->forCompany($orphan)->create();
        $this->insertStatistics([['YMD' => '2026-01-25', 'sspId' => $endpoint->id, 'dspId' => $this->endpointOf($this->beta), 'dspSpend' => 40, 'sspSpend' => 30]]);

        $rows = $this->rows();
        $row = array_column($rows, null, 'companyName')['Orphan Supply'];

        $this->assertNull($row['companyId']);
        $this->assertEquals(30, $row['sspSpend']);
        $this->assertEqualsWithDelta(250, array_sum(array_column($rows, 'sspSpend')), 0.005);
    }

    public function test_a_rename_changes_the_label_and_no_number(): void
    {
        $before = $this->rows();
        $this->app->make(RenameCompany::class)->handle(Actor::exchange(), $this->linked, 'Sky Apex Holdings');
        $this->app->make(ClickHouseSchemaService::class)->reloadDictionaries();
        $after = $this->rows();

        $strip = fn (array $rows): array => array_map(fn (array $r): array => array_diff_key($r, ['companyName' => 1]), $rows);
        $this->assertSame($strip($before), $strip($after));
        $this->assertContains('Sky Apex Holdings', array_column($after, 'companyName'));
        $this->assertNotContains('Sky Apex', array_column($after, 'companyName'));
    }

    public function test_linking_two_accounts_merges_their_rows_into_one_company(): void
    {
        $this->postJson('/api/v1/companies/links', ['supplyAccountId' => $this->moon->id, 'demandAccountId' => $this->beta->id], $this->asExchange())->assertCreated();

        $rows = $this->rows();
        $byName = array_column($rows, null, 'companyName');

        $this->assertCount(2, $rows);
        $this->assertSame('buyer,seller', $byName['Moon Supply']['companySides']);
        $this->assertEquals(150, $byName['Moon Supply']['sspSpend']);
        $this->assertEquals(200, $byName['Moon Supply']['dspSpend']);
    }

    public function test_the_report_is_exchange_only_and_inside_the_allow_list(): void
    {
        $payload = $this->payload();

        // The company list is the exchange's: a buyer or seller asking for companies is refused, not stripped.
        $this->postJson('/api/v1/reports/by-company', $payload, $this->asBuyer($this->apex))->assertUnprocessable();
        $this->postJson('/api/v1/reports/by-company', $payload, $this->asSeller($this->sky))->assertUnprocessable();
        $this->postJson('/api/v1/reports/by-company', [...$payload, 'metrics' => ['sold']], $this->asExchange())->assertUnprocessable();
        $this->postJson('/api/v1/reports/by-company', [...$payload, 'filters' => [['name' => 'sspId', 'operator' => '=', 'value' => 1]]], $this->asExchange())->assertUnprocessable();
        $this->getJson('/api/v1/me', $this->asExchange())->assertJsonFragment(['capabilities' => ['financial-overview', 'profit-by', 'arpc', 'platform-statistics', 'by-company', 'company-changes', 'export', 'company-links']]);
    }

    public function test_ordering_and_paging(): void
    {
        $rows = $this->postJson('/api/v1/reports/by-company', [...$this->payload(), 'orderField' => 'companyName', 'orderDirection' => 'asc', 'perPage' => 2], $this->asExchange())
            ->assertOk()->assertJsonPath('total', 3)->json('data');

        $this->assertSame(['Beta Demand', 'Moon Supply'], array_column($rows, 'companyName'));
    }

    public function test_only_the_requested_metrics_are_returned(): void
    {
        $rows = $this->postJson('/api/v1/reports/by-company', [...$this->payload(), 'metrics' => ['sspSpend']], $this->asExchange())->assertOk()->json('data');

        $this->assertSame(['companyId', 'companyName', 'companySides', 'sspSpend'], array_keys($rows[0]));
    }

    public function test_the_export_has_the_same_rows(): void
    {
        $csv = $this->post('/api/v1/reports/by-company/export', [...$this->payload(), 'format' => 'csv'], $this->asExchange())->assertOk()->getContent();

        $this->assertStringContainsString('Sky Apex', (string) $csv);
        $this->assertStringContainsString('Moon Supply', (string) $csv);
    }

    public function test_loss_making_companies_are_hidden_by_the_filter_but_the_total_ignores_it(): void
    {
        $this->addLossMaker();
        $loss = ['name' => 'netProfit', 'operator' => '>', 'value' => 0];

        $all = $this->postJson('/api/v1/reports/by-company', $this->payload(), $this->asExchange())->assertOk()->json('data');
        $shown = $this->postJson('/api/v1/reports/by-company', [...$this->payload(), 'filters' => [$loss]], $this->asExchange())->assertOk()->json('data');

        $this->assertContains('Loss Supply', array_column($all, 'companyName'));
        $this->assertNotContains('Loss Supply', array_column($shown, 'companyName'));
        $this->assertNotContains('Gamma Demand', array_column($shown, 'companyName'));
        $this->assertCount(count($all) - 2, $shown);

        $total = ['dimensions' => [], 'metrics' => ['sspSpend', 'dspSpend', 'netProfit']];
        $unfiltered = $this->postJson('/api/v1/reports/by-company', [...$this->payload(), ...$total], $this->asExchange())->json('data');
        $filtered = $this->postJson('/api/v1/reports/by-company', [...$this->payload(), ...$total, 'filters' => [$loss]], $this->asExchange())->assertOk()->json('data');
        $this->assertSame($unfiltered, $filtered);
        $this->assertEquals(360, $filtered[0]['dspSpend']); // the loss-making deal is in the Total
    }

    public function test_the_manager_filter_limits_the_companies_and_the_total_to_that_manager(): void
    {
        $manager = DB::table('users')->insertGetId(['name' => 'Mia', 'email' => 'mia@example.test', 'role' => 'account-manager', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('ssp_companies')->where('id', $this->moon->id)->update(['account_manager_id' => $manager]);
        $filter = [['name' => 'accountManagerId', 'operator' => '=', 'value' => $manager]];

        $rows = $this->postJson('/api/v1/reports/by-company', [...$this->payload(), 'filters' => $filter], $this->asExchange())->assertOk()->json('data');
        $total = $this->postJson('/api/v1/reports/by-company', [...$this->payload(), 'dimensions' => [], 'metrics' => ['sspSpend', 'dspSpend'], 'filters' => $filter], $this->asExchange())->assertOk()->json('data');
        $none = $this->postJson('/api/v1/reports/by-company', [...$this->payload(), 'filters' => [['name' => 'accountManagerId', 'operator' => '=', 'value' => $manager + 1]]], $this->asExchange())->assertOk()->json('data');

        $this->assertSame(['Moon Supply'], array_column($rows, 'companyName'));
        $this->assertEquals(150, $total[0]['sspSpend']);
        $this->assertEquals(0, $total[0]['dspSpend']); // Moon only sells
        $this->assertSame([], $none);
    }

    public function test_one_company_and_one_side_can_be_selected_by_id(): void
    {
        $byName = array_column($this->rows(), null, 'companyName');
        $id = $byName['Sky Apex']['companyId'];

        $company = $this->postJson('/api/v1/reports/by-company', [...$this->payload(), 'filters' => [['name' => 'companyId', 'operator' => '=', 'value' => $id]]], $this->asExchange())->assertOk()->json('data');
        $many = $this->postJson('/api/v1/reports/by-company', [...$this->payload(), 'filters' => [['name' => 'companyId', 'operator' => 'IN', 'value' => [$id, $byName['Moon Supply']['companyId']]]]], $this->asExchange())->assertOk()->json('data');
        $sides = $this->postJson('/api/v1/reports/by-company', [...$this->payload(), 'dimensions' => ['side'], 'metrics' => ['netProfit'], 'filters' => [['name' => 'companyId', 'operator' => '=', 'value' => $id]]], $this->asExchange())->assertOk()->json('data');
        $buyerOnly = $this->postJson('/api/v1/reports/by-company', [...$this->payload(), 'dimensions' => ['side'], 'metrics' => ['netProfit'], 'filters' => [['name' => 'side', 'operator' => '=', 'value' => 'buyer']]], $this->asExchange())->assertOk()->json('data');

        $this->assertSame(['Sky Apex'], array_column($company, 'companyName'));
        $this->assertCount(2, $many);
        $this->assertEquals(['buyer' => 20, 'seller' => 20], array_column($sides, 'netProfit', 'side'));
        $this->assertSame(['buyer'], array_column($buyerOnly, 'side'));
    }

    public function test_the_figures_reconcile_to_the_cent(): void
    {
        $this->addLossMaker();
        $metrics = ['sspSpend', 'dspSpend', 'profit', 'netProfitDeduction', 'netProfit', 'netBoughtSold'];

        $total = $this->postJson('/api/v1/reports/by-company', [...$this->payload(), 'dimensions' => [], 'metrics' => $metrics], $this->asExchange())->assertOk()->json('data.0');
        $rows = $this->postJson('/api/v1/reports/by-company', [...$this->payload(), 'metrics' => $metrics], $this->asExchange())->assertOk()->json('data');

        // Σ sold = seller payout, Σ bought = buyer spend; bought - sold = gross; gross - deduction = net profit.
        $this->assertEqualsWithDelta($total['sspSpend'], array_sum(array_column($rows, 'sspSpend')), 0.005);
        $this->assertEqualsWithDelta($total['dspSpend'], array_sum(array_column($rows, 'dspSpend')), 0.005);
        $this->assertEqualsWithDelta($total['dspSpend'] - $total['sspSpend'], $total['profit'], 0.005);
        $this->assertEqualsWithDelta($total['profit'] - $total['netProfitDeduction'], $total['netProfit'], 0.005);
        $this->assertEqualsWithDelta($total['profit'], $total['netBoughtSold'], 0.005);
        foreach ($rows as $row) {
            $this->assertEqualsWithDelta(($row['dspSpend'] ?? 0) - ($row['sspSpend'] ?? 0), $row['netBoughtSold'], 0.005, $row['companyName']);
            $this->assertEqualsWithDelta($row['profit'] - $row['netProfitDeduction'], $row['netProfit'], 0.005, $row['companyName']);
        }
    }

    /** A seller paid more than its buyer spent (10 % revenue share): both companies lose. */
    private function addLossMaker(): void
    {
        $seller = SspCompany::factory()->create(['name' => 'Loss Supply']);
        $buyer = DspCompany::factory()->create(['name' => 'Gamma Demand']);
        $ssp = SettingsSsp::factory()->forCompany($seller)->create();
        $dsp = SettingsDsp::factory()->forCompany($buyer)->revenueShare(10)->create();
        $this->company('Loss Supply', [['ssp_companies', $seller->id]]);
        $this->company('Gamma Demand', [['dsp_companies', $buyer->id]]);
        $this->insertStatistics([['YMD' => '2026-01-26', 'sspId' => $ssp->id, 'dspId' => $dsp->id, 'dspSpend' => 60, 'sspSpend' => 90]]);
        $this->app->make(ClickHouseSchemaService::class)->reloadDictionaries();
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function rows(): array
    {
        return $this->postJson('/api/v1/reports/by-company', $this->payload(), $this->asExchange())->assertOk()->json('data');
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(): array
    {
        return ['dateFrom' => '2026-01-01', 'dateTo' => '2026-01-31', 'dimensions' => ['companyId', 'companyName', 'companySides'], 'metrics' => ['sspSpend', 'dspSpend', 'netProfit']];
    }

    /**
     * @param  array<string, string>  $headers
     * @param  list<string>  $dimensions
     */
    private function sum(string $report, array $headers, array $dimensions, string $metric): float
    {
        $rows = $this->postJson("/api/v1/reports/$report", [
            'dateFrom' => '2026-01-01', 'dateTo' => '2026-01-31', 'dimensions' => $dimensions, 'metrics' => [$metric], 'dateGroup' => 'month',
        ], $headers)->assertOk()->json('data');

        return (float) array_sum(array_column($rows, $metric));
    }

    /**
     * @param  list<array{0: string, 1: int}>  $accounts
     */
    private function company(string $name, array $accounts): int
    {
        $id = DB::table('companies')->insertGetId(['name' => $name, 'created_at' => now(), 'updated_at' => now()]);
        foreach ($accounts as [$table, $accountId]) {
            DB::table($table)->where('id', $accountId)->update(['company_id' => $id]);
        }

        return $id;
    }

    private function endpointOf(DspCompany $company): int
    {
        return (int) DB::table('dsp_settings')->where('account_id', $company->id)->value('id');
    }
}

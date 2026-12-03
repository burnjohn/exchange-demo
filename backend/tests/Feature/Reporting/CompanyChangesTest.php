<?php

namespace Tests\Feature\Reporting;

use Exchange\Domain\Reporting\CompanyChanges;
use Exchange\Infrastructure\ClickHouse\ClickHouseSchemaService;
use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SettingsDsp;
use Exchange\Infrastructure\Persistence\Models\SettingsSsp;
use Exchange\Infrastructure\Persistence\Models\SspCompany;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\TestCase;

/**
 * WC AC-1 - AC-7, AC-10, AC-11, AC-13: what moved against the previous period, from the by-company figures of both
 * windows. Period Sep - Nov 2026, previous Jun - Aug 2026. Each test company is a buyer with its own seller and no
 * revenue share, so its net profit is spend minus payout: `trade('Name', 'date', net)` buys 1,000 + net for 1,000.
 */
class CompanyChangesTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;

    /** @var array<string, array{ssp: int, dsp: int}> */
    private array $endpoints = [];

    /** @var list<array<string, mixed>> */
    private array $deals = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpClickHouse();
    }

    public function test_every_kind_is_found_and_the_thresholds_need_three_percent_and_a_thousand_dollars(): void
    {
        $this->trade('Lossy', '2026-07-10', 500)->trade('Lossy', '2026-10-10', -200);
        $this->trade('Gone', '2026-08-20', 2000);
        $this->trade('Falling', '2026-07-10', 10000)->trade('Falling', '2026-10-10', 8500);
        $this->trade('Edge 2.9 pct', '2026-07-10', 100000)->trade('Edge 2.9 pct', '2026-10-10', 97100);
        $this->trade('Edge 999 usd', '2026-07-10', 20000)->trade('Edge 999 usd', '2026-10-10', 19001);
        $this->trade('Edge both', '2026-07-10', 30000)->trade('Edge both', '2026-10-10', 29000);
        $this->trade('Exactly 3 pct', '2026-07-10', 40000)->trade('Exactly 3 pct', '2026-10-10', 38800);
        $this->trade('Fresh', '2026-11-10', 400)->trade('Fresh', '2026-10-05', 300);
        $this->trade('Rising', '2026-07-10', 5000)->trade('Rising', '2026-10-10', 6500);
        $this->trade('Zero before', '2026-07-10', 0)->trade('Zero before', '2026-10-10', 1500);
        $this->trade('New loss', '2026-10-10', -300);
        $this->trade('Flat', '2026-07-10', 10000)->trade('Flat', '2026-10-10', 10100);
        $this->trade('Small rise', '2026-07-10', 2000)->trade('Small rise', '2026-10-10', 2900);
        $this->publish();

        $kinds = $this->kinds($this->changes()['items']);

        $this->assertSame('loss', $kinds['Lossy']);
        $this->assertSame('stopped', $kinds['Gone']);
        $this->assertSame('dropped', $kinds['Falling']);
        $this->assertArrayNotHasKey('Edge 2.9 pct', $kinds);
        $this->assertArrayNotHasKey('Edge 999 usd', $kinds);
        $this->assertSame('dropped', $kinds['Edge both']);
        $this->assertSame('dropped', $kinds['Exactly 3 pct']);
        $this->assertSame('new', $kinds['Fresh']);
        $this->assertSame('grew', $kinds['Rising']);
        $this->assertSame('grew', $kinds['Zero before']); // it had deals: not "new"; the change is at least $1,000
        $this->assertSame('loss', $kinds['New loss']); // new and loss-making: listed once, as the most urgent kind
        $this->assertArrayNotHasKey('Flat', $kinds);
        $this->assertArrayNotHasKey('Small rise', $kinds); // +900 is 45 % but under $1,000
    }

    public function test_an_item_carries_both_periods_both_sides_and_the_deal_dates(): void
    {
        $this->trade('Gone', '2026-08-20', 2000)->trade('Gone', '2026-07-02', 500);
        $this->trade('Fresh', '2026-11-10', 400)->trade('Fresh', '2026-10-05', 300);
        $this->publish();

        $items = array_column($this->changes()['items'], null, 'name');

        $gone = $items['Gone'];
        $this->assertSame(['companyId', 'name', 'sides', 'kind', 'netProfit', 'netProfitPrevious', 'bought', 'boughtPrevious', 'sold', 'soldPrevious', 'lastDealOn'], array_keys($gone));
        $this->assertSame(['buyer'], $gone['sides']);
        $this->assertEquals([0, 2500], [$gone['netProfit'], $gone['netProfitPrevious']]);
        $this->assertEquals([0, 3000 + 1500], [$gone['bought'], $gone['boughtPrevious']]);
        $this->assertNull($gone['sold']);
        $this->assertSame('2026-08-20', $gone['lastDealOn']);
        $this->assertSame('2026-10-05', $items['Fresh']['firstDealOn']);
        $this->assertArrayNotHasKey('lastDealOn', $items['Fresh']);
    }

    public function test_the_list_is_ordered_by_kind_then_by_change_then_by_name_and_counts_cover_every_kind(): void
    {
        $this->trade('Zed grew', '2026-07-10', 5000)->trade('Zed grew', '2026-10-10', 6500);
        $this->trade('Abe grew', '2026-07-10', 5000)->trade('Abe grew', '2026-10-10', 6500);
        $this->trade('Big grew', '2026-07-10', 5000)->trade('Big grew', '2026-10-10', 9000);
        $this->trade('Fell', '2026-07-10', 10000)->trade('Fell', '2026-10-10', 8000);
        $this->trade('Fell more', '2026-07-10', 10000)->trade('Fell more', '2026-10-10', 5000);
        $this->trade('Lossy', '2026-07-10', 500)->trade('Lossy', '2026-10-10', -200);
        $this->trade('Fresh', '2026-10-05', 300);
        $this->trade('Gone', '2026-08-20', 2000);
        $this->publish();

        $changes = $this->changes();

        $this->assertSame(
            ['Lossy', 'Gone', 'Fell more', 'Fell', 'Fresh', 'Big grew', 'Abe grew', 'Zed grew'],
            array_column($changes['items'], 'name'),
        );
        $this->assertSame(['loss' => 1, 'stopped' => 1, 'dropped' => 2, 'new' => 1, 'grew' => 3], $changes['counts']);
        $this->assertSame(CompanyChanges::KINDS, array_keys($changes['counts']));
    }

    public function test_a_kind_limits_the_items_and_not_the_counts(): void
    {
        $this->trade('Gone', '2026-08-20', 2000)->trade('Rising', '2026-07-10', 5000)->trade('Rising', '2026-10-10', 6500);
        $this->publish();

        $changes = $this->raw(['kind' => 'grew']);

        $this->assertSame(['Rising', 'Rising Supply'], array_column($changes['items'], 'name'));
        $this->assertSame(['grew'], array_unique(array_column($changes['items'], 'kind')));
        $this->assertSame(2, $changes['counts']['stopped']); // counts of every kind, whatever `kind` was asked
    }

    public function test_the_manager_filter_limits_the_list_and_the_counts(): void
    {
        $mine = DB::table('users')->insertGetId(['name' => 'Mia', 'email' => 'mia@example.test', 'role' => 'account-manager', 'created_at' => now(), 'updated_at' => now()]);
        $this->trade('Mine gone', '2026-08-20', 2000)->trade('Not mine gone', '2026-08-21', 3000);
        $this->publish();
        DB::table('dsp_companies')->where('name', 'Mine gone')->update(['account_manager_id' => $mine]);
        $this->app->make(ClickHouseSchemaService::class)->reloadDictionaries();

        $changes = $this->raw(['manager' => $mine]);

        $this->assertSame(['Mine gone'], array_column($changes['items'], 'name')); // its seller has another manager (none)
        $this->assertSame(1, $changes['counts']['stopped']);
    }

    public function test_without_a_previous_period_only_new_and_loss_can_be_listed(): void
    {
        $this->trade('Fresh', '2026-10-05', 300)->trade('New loss', '2026-10-10', -300);
        $this->publish();

        $changes = $this->changes();

        $this->assertFalse($changes['previousPeriod']['hasData']);
        $this->assertSame(['New loss', 'Fresh'], array_column($changes['items'], 'name'));
        $this->assertSame(['loss' => 1, 'stopped' => 0, 'dropped' => 0, 'new' => 1, 'grew' => 0], $changes['counts']);
        $this->assertSame(['from' => '2026-06-01', 'to' => '2026-08-31'], array_diff_key($changes['previousPeriod'], ['hasData' => 1]));
    }

    public function test_a_period_that_ends_mid_month_compares_with_the_same_number_of_days(): void
    {
        $this->trade('Early', '2026-10-05', 3000)->trade('Early', '2026-11-05', 3000);   // inside both windows
        $this->trade('Late', '2026-10-20', 9000);                                          // after Oct 15: not in the previous window
        $this->publish();

        $changes = $this->changes(['period' => ['from' => '2026-11-01', 'to' => '2026-11-15']]);

        $this->assertSame(['from' => '2026-10-01', 'to' => '2026-10-15', 'hasData' => true], $changes['previousPeriod']);
        $kinds = $this->kinds($changes['items']);
        $this->assertArrayNotHasKey('Late', $kinds); // its Oct 20 deal is outside Oct 1 - 15 and it has none in Nov 1 - 15
        $this->assertArrayNotHasKey('Early', $kinds);
    }

    public function test_the_figures_equal_the_by_company_rows_of_the_same_period(): void
    {
        $this->trade('Falling', '2026-07-10', 10000)->trade('Falling', '2026-10-10', 8500);
        $this->publish();

        $item = array_column($this->raw()['items'], null, 'name')['Falling'];
        $row = collect($this->postJson('/api/v1/reports/by-company', [
            'dateFrom' => '2026-09-01', 'dateTo' => '2026-11-30', 'dimensions' => ['companyId'], 'metrics' => ['netProfit', 'dspSpend'], 'comparison' => true,
            'dateFromComparison' => '2026-06-01', 'dateToComparison' => '2026-08-31',
        ], ['X-Persona' => 'exchange'])->assertOk()->json('data'))->firstWhere('companyId', $item['companyId']);

        $this->assertEquals($row['netProfit'], $item['netProfit']);
        $this->assertEquals($row['netProfitComparison'], $item['netProfitPrevious']);
        $this->assertEquals($row['dspSpend'], $item['bought']);
        $this->assertEquals($row['dspSpendComparison'], $item['boughtPrevious']);
    }

    public function test_the_thresholds_are_named_constants(): void
    {
        $this->assertSame(3.0, CompanyChanges::MIN_CHANGE_PERCENT);
        $this->assertSame(1000.0, CompanyChanges::MIN_CHANGE_DOLLARS);
    }

    // ---------------------------------------------------------------------------------------------------------

    /**
     * @param  list<array<string, mixed>>  $items
     * @return array<string, string>
     */
    private function kinds(array $items): array
    {
        return array_column($items, 'kind', 'name');
    }

    /**
     * The answer as the buyers see it: every test buyer has a seller whose figures mirror its own (the same deals, no
     * revenue share), so the sellers are left out and the counts, which saw both, are halved.
     *
     * @param  array<string, mixed>  $override
     * @return array<string, mixed>
     */
    private function changes(array $override = []): array
    {
        $changes = $this->raw($override);
        $changes['items'] = array_values(array_filter($changes['items'], fn (array $i): bool => ! str_ends_with($i['name'], ' Supply')));
        $changes['counts'] = array_map(function (int $n): int {
            $this->assertSame(0, $n % 2, 'a buyer and its mirrored seller are listed together');

            return intdiv($n, 2);
        }, $changes['counts']);

        return $changes;
    }

    /**
     * @param  array<string, mixed>  $override
     * @return array<string, mixed>
     */
    private function raw(array $override = []): array
    {
        return $this->postJson('/api/v1/reports/company-changes', ['period' => ['from' => '2026-09-01', 'to' => '2026-11-30'], ...$override], ['X-Persona' => 'exchange'])
            ->assertOk()->json();
    }

    /** One deal of a test company: it buys for `1,000 + net` what its seller is paid 1,000 for. */
    private function trade(string $name, string $date, float $net): self
    {
        if (! isset($this->endpoints[$name])) {
            $buyer = DspCompany::factory()->create(['name' => $name]);
            $seller = SspCompany::factory()->create(['name' => "$name Supply"]);
            $this->endpoints[$name] = [
                'dsp' => SettingsDsp::factory()->forCompany($buyer)->revenueShare(0)->create()->id,
                'ssp' => SettingsSsp::factory()->forCompany($seller)->create()->id,
            ];
            foreach ([['dsp_companies', $buyer->id, $name], ['ssp_companies', $seller->id, "$name Supply"]] as [$table, $id, $label]) {
                $company = DB::table('companies')->insertGetId(['name' => $label, 'created_at' => now(), 'updated_at' => now()]);
                DB::table($table)->where('id', $id)->update(['company_id' => $company]);
            }
        }
        $this->deals[] = ['YMD' => $date, 'sspId' => $this->endpoints[$name]['ssp'], 'dspId' => $this->endpoints[$name]['dsp'], 'dspSpend' => 1000 + $net, 'sspSpend' => 1000];

        return $this;
    }

    private function publish(): void
    {
        $this->insertStatistics($this->deals);
    }
}

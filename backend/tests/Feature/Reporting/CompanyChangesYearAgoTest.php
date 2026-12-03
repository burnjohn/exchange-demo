<?php

namespace Tests\Feature\Reporting;

use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SettingsDsp;
use Exchange\Infrastructure\Persistence\Models\SettingsSsp;
use Exchange\Infrastructure\Persistence\Models\SspCompany;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\TestCase;

/**
 * WYA AC-2, AC-3, AC-6, AC-7: `compare=year` compares with the same calendar dates one year earlier, with the kinds,
 * thresholds and order of the previous-period comparison; a baseline with data for only part of its days is cut (both
 * windows) to the covered days. Each test company is a buyer with its own seller, as in CompanyChangesTest.
 */
class CompanyChangesYearAgoTest extends TestCase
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

    public function test_year_ago_ac2_every_kind_is_found_against_the_same_months_a_year_earlier(): void
    {
        // The previous period (Jun - Aug 2026) is a trap: Sep - Nov 2025 decides.
        $this->trade('Anchor', '2025-09-01', 100)->trade('Anchor', '2026-10-10', 100); // data starts on the first baseline day; flat, so not listed
        $this->trade('Lossy', '2025-09-10', 500)->trade('Lossy', '2026-10-10', -200)->trade('Lossy', '2026-07-10', 9999);
        $this->trade('Gone', '2025-10-20', 2000);
        $this->trade('Falling', '2025-09-10', 10000)->trade('Falling', '2026-10-10', 8500);
        $this->trade('Edge 999 usd', '2025-09-10', 20000)->trade('Edge 999 usd', '2026-10-10', 19001);
        $this->trade('Fresh', '2026-11-10', 400)->trade('Fresh', '2026-10-05', 300)->trade('Fresh', '2026-07-05', 300);
        $this->trade('Rising', '2025-09-10', 5000)->trade('Rising', '2026-10-10', 6500);
        $this->trade('Flat', '2025-09-10', 10000)->trade('Flat', '2026-10-10', 10100);
        $this->publish();

        $changes = $this->changes();

        $this->assertSame('year', $changes['compare']);
        $this->assertSame(['from' => '2025-09-01', 'to' => '2025-11-30', 'hasData' => true], $changes['previousPeriod']);
        $this->assertArrayNotHasKey('coveredFrom', $changes);
        $this->assertSame(
            ['Lossy' => 'loss', 'Gone' => 'stopped', 'Falling' => 'dropped', 'Fresh' => 'new', 'Rising' => 'grew'],
            array_column($changes['items'], 'kind', 'name'),
        );
        $this->assertSame(['loss' => 1, 'stopped' => 1, 'dropped' => 1, 'new' => 1, 'grew' => 1], $changes['counts']);

        $items = array_column($changes['items'], null, 'name');
        $this->assertSame('2025-10-20', $items['Gone']['lastDealOn']);
        $this->assertSame('2026-10-05', $items['Fresh']['firstDealOn']);
        $this->assertEquals([-200, 500], [$items['Lossy']['netProfit'], $items['Lossy']['netProfitPrevious']]);
    }

    public function test_year_ago_ac2_the_figures_equal_the_by_company_rows_of_both_windows(): void
    {
        $this->trade('Falling', '2025-09-10', 10000)->trade('Falling', '2025-11-30', 500)->trade('Falling', '2026-10-10', 8500);
        $this->publish();

        $falling = array_column($this->changes()['items'], null, 'name')['Falling'];
        $rows = fn (string $from, string $to): array => array_column($this->postJson('/api/v1/reports/by-company', [
            'dateFrom' => $from, 'dateTo' => $to, 'dimensions' => ['companyId', 'companyName'], 'metrics' => ['netProfit', 'dspSpend'],
        ], ['X-Persona' => 'exchange'])->assertOk()->json('data'), null, 'companyName');

        $this->assertEquals($rows('2026-09-01', '2026-11-30')['Falling']['netProfit'], $falling['netProfit']);
        $this->assertEquals($rows('2025-09-01', '2025-11-30')['Falling']['netProfit'], $falling['netProfitPrevious']);
        $this->assertEquals($rows('2025-09-01', '2025-11-30')['Falling']['dspSpend'], $falling['boughtPrevious']);
    }

    public function test_year_ago_ac3_a_period_ending_mid_month_is_cut_to_the_same_days_a_year_earlier(): void
    {
        $this->trade('Anchor', '2025-12-01', 100);
        $this->trade('Falling', '2025-12-02', 10000)->trade('Falling', '2025-12-20', 90000)->trade('Falling', '2026-12-02', 8000);
        $this->publish();

        $changes = $this->changes(['period' => ['from' => '2026-12-01', 'to' => '2026-12-03']]);

        $this->assertSame(['from' => '2025-12-01', 'to' => '2025-12-03', 'hasData' => true], $changes['previousPeriod']);
        $this->assertEquals(10000, array_column($changes['items'], null, 'name')['Falling']['netProfitPrevious']); // Dec 20 is outside
    }

    public function test_year_ago_ac6_no_data_a_year_ago_lists_only_new_and_loss_making(): void
    {
        $this->trade('Fresh', '2026-10-05', 400)->trade('Lossy', '2026-10-05', -300)->trade('Steady', '2026-07-05', 5000)->trade('Steady', '2026-10-05', 9000);
        $this->publish();

        $changes = $this->changes();

        $this->assertSame(['from' => '2025-09-01', 'to' => '2025-11-30', 'hasData' => false], $changes['previousPeriod']);
        $this->assertArrayNotHasKey('coveredFrom', $changes);
        $this->assertEqualsCanonicalizing(['Fresh' => 'new', 'Lossy' => 'loss', 'Steady' => 'new'], array_column($changes['items'], 'kind', 'name'));
        $this->assertSame(0, $changes['counts']['grew'] + $changes['counts']['dropped'] + $changes['counts']['stopped']);
    }

    public function test_year_ago_ac7_a_baseline_with_data_for_part_of_its_days_cuts_both_windows(): void
    {
        // Data a year ago starts on Oct 1 2025. September 2026 deals are outside the compared days.
        $this->trade('Anchor', '2025-10-01', 100);
        $this->trade('Rising', '2025-10-15', 5000)->trade('Rising', '2026-10-10', 6500)->trade('Rising', '2026-09-10', 99000);
        $this->trade('Fresh', '2026-09-10', 400)->trade('Fresh', '2026-10-05', 400);
        $this->trade('Gone', '2025-10-20', 2000);
        $this->publish();

        $changes = $this->changes();

        $this->assertSame(['from' => '2025-10-01', 'to' => '2025-11-30', 'hasData' => true], $changes['previousPeriod']);
        $this->assertSame('2025-10-01', $changes['coveredFrom']);
        $items = array_column($changes['items'], null, 'name');
        $this->assertEquals(6500, $items['Rising']['netProfit']); // 99,000 of Sep 2026 is not counted
        $this->assertEquals(5000, $items['Rising']['netProfitPrevious']);
        $this->assertSame('2026-10-05', $items['Fresh']['firstDealOn']);
        $this->assertSame('stopped', $items['Gone']['kind']);
    }

    public function test_year_ago_ac7_the_first_day_with_data_is_found_across_every_company_whatever_the_manager(): void
    {
        $this->trade('Early', '2025-09-05', 1000)->trade('Rising', '2025-10-15', 5000)->trade('Rising', '2026-10-10', 6500);
        $this->publish();

        // A manager filter does not change which days the baseline covers: data starts on Sep 5, not Oct 15.
        $changes = $this->changes(['manager' => 999999]);

        $this->assertSame('2025-09-05', $changes['coveredFrom']);
        $this->assertSame('2025-09-05', $changes['previousPeriod']['from']);
        $this->assertSame([], $changes['items']);
    }

    public function test_year_ago_ac2_the_kind_filter_limits_items_and_not_counts_and_previous_stays_the_default(): void
    {
        $this->trade('Gone', '2025-10-20', 2000)->trade('Rising', '2025-09-10', 5000)->trade('Rising', '2026-10-10', 6500)->trade('Rising', '2026-07-10', 100);
        $this->publish();

        $year = $this->changes(['kind' => 'grew']);
        $this->assertSame(['Rising'], array_column($year['items'], 'name'));
        $this->assertSame(1, $year['counts']['stopped']);

        $default = $this->changes(['compare' => 'previous']);
        $this->assertSame('previous', $default['compare']);
        $this->assertSame(['from' => '2026-06-01', 'to' => '2026-08-31', 'hasData' => true], $default['previousPeriod']);
    }

    /**
     * Buyers only: each test buyer's mirrored seller is left out and the counts, which saw both, are halved.
     *
     * @param  array<string, mixed>  $override
     * @return array<string, mixed>
     */
    private function changes(array $override = []): array
    {
        $changes = $this->postJson('/api/v1/reports/company-changes', ['period' => ['from' => '2026-09-01', 'to' => '2026-11-30'], 'compare' => 'year', ...$override], ['X-Persona' => 'exchange'])
            ->assertOk()->json();
        $changes['items'] = array_values(array_filter($changes['items'], fn (array $i): bool => ! str_ends_with($i['name'], ' Supply')));
        $changes['counts'] = array_map(fn (int $n): int => intdiv($n, 2), $changes['counts']);

        return $changes;
    }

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

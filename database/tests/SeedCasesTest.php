<?php

namespace Database\Tests;

use Database\Seeders\CompanySeeder;
use Database\Seeders\ReferenceDataSeeder;
use Database\Seeders\StatisticsSeeder;
use Exchange\Infrastructure\ClickHouse\ClickHouseConnection;
use Exchange\Infrastructure\ClickHouse\ClickHouseSchemaService;
use Exchange\Infrastructure\Persistence\Models\SettingsSsp;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use ReflectionMethod;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\TestCase;

/**
 * The cases the demo seed must keep (AC22): companies on both sides, a renamed company, a spelling-variant pair.
 * Statistics are not seeded here: the company seeder must not touch them (the golden suite pins the numbers).
 */
class SeedCasesTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpClickHouse();
        $this->seed(ReferenceDataSeeder::class);
        $this->seed(CompanySeeder::class);
    }

    public function test_every_account_has_a_company(): void
    {
        $this->assertSame(0, DB::table('ssp_companies')->whereNull('company_id')->count());
        $this->assertSame(0, DB::table('dsp_companies')->whereNull('company_id')->count());
    }

    public function test_at_least_five_companies_have_both_accounts_with_a_stored_link(): void
    {
        $both = DB::table('companies as c')
            ->join('ssp_companies as s', 's.company_id', '=', 'c.id')
            ->join('dsp_companies as d', 'd.company_id', '=', 'c.id')
            ->count();

        $this->assertGreaterThanOrEqual(5, $both);
        $this->assertSame($both, DB::table('company_links')->count());
        $this->assertSame(0, DB::table('company_links')->whereNull('linked_by')->orWhereNull('linked_at')->count());
    }

    public function test_one_company_is_renamed_and_keeps_its_accounts(): void
    {
        $company = DB::table('companies')->where('name', CompanySeeder::RENAMED_TO)->first();

        $this->assertNotNull($company);
        $this->assertTrue(DB::table('ssp_companies')->where('company_id', $company->id)->where('name', CompanySeeder::RENAMED_FROM)->exists());
        $this->assertSame(0, DB::table('ssp_companies')->where('company_id', $company->id)->where('name', $company->name)->count());
        $this->assertSame(0, DB::table('dsp_companies')->where('company_id', $company->id)->where('name', $company->name)->count());
    }

    public function test_a_spelling_variant_pair_exists_and_is_not_linked(): void
    {
        $variant = DB::table('dsp_companies')->where('name', CompanySeeder::SPELLING_VARIANT_DEMAND)->first();

        $this->assertNotNull($variant);
        $this->assertFalse(DB::table('company_links')->where('demand_account_id', $variant->id)->exists());
        $this->assertSame('pixelwavepublishing', $this->normalized(CompanySeeder::SPELLING_VARIANT_DEMAND));
        $this->assertTrue(DB::table('ssp_companies')->get()->contains(fn ($s): bool => $this->normalized($s->name) === 'pixelwavepublishing'));
    }

    public function test_the_seed_adds_no_endpoints_for_the_new_account(): void
    {
        $variant = DB::table('dsp_companies')->where('name', CompanySeeder::SPELLING_VARIANT_DEMAND)->first();

        $this->assertNotNull($variant);
        $this->assertSame(0, DB::table('dsp_settings')->where('account_id', $variant->id)->count());
    }

    public function test_demo_slices_have_wins_between_impressions_and_bids(): void
    {
        $this->seedDemoSlices();

        $broken = $this->query('SELECT count() AS c FROM platform_statistics WHERE wins < impressions OR wins > bids')[0]['c'];
        $above = $this->query('SELECT count() AS c FROM platform_statistics WHERE wins > impressions')[0]['c'];

        $this->assertSame(0, (int) $broken);
        $this->assertGreaterThan(0, (int) $above, 'wins must differ from impressions in the demo slices');
    }

    public function test_demo_sellers_trade_in_two_to_five_countries(): void
    {
        $this->seedDemoSlices();

        $rows = $this->query('SELECT sspId, country, sum(impressions) AS imp FROM platform_statistics GROUP BY sspId, country');
        $byseller = [];
        foreach ($rows as $row) {
            $byseller[(int) $row['sspId']][$row['country']] = (int) $row['imp'];
        }
        $this->assertNotSame([], $byseller);

        foreach ($byseller as $sspId => $countries) {
            $this->assertGreaterThanOrEqual(2, count($countries), "seller endpoint $sspId");
            $this->assertLessThanOrEqual(5, count($countries), "seller endpoint $sspId");

            arsort($countries);
            $home = SettingsSsp::query()->with('company')->findOrFail($sspId)->company->country;
            $this->assertSame($home, array_key_first($countries), "seller endpoint $sspId: the home country is the largest");
        }
    }

    public function test_demo_exchange_has_more_than_eight_countries(): void
    {
        $this->seedDemoSlices();

        $this->assertGreaterThan(8, (int) $this->query('SELECT uniqExact(country) AS c FROM platform_statistics')[0]['c']);
    }

    public function test_demo_device_mix_has_the_four_main_devices(): void
    {
        $this->seedDemoSlices();

        $devices = array_map(intval(...), array_column($this->query('SELECT DISTINCT deviceType FROM platform_statistics'), 'deviceType'));
        sort($devices);

        $this->assertSame([1, 2, 3, 4], $devices);
    }

    public function test_demo_heatmap_has_every_cell(): void
    {
        $this->seedDemoSlices();

        $from = now()->subMonths(3)->startOfMonth()->toDateString();
        $to = now()->startOfMonth()->toDateString();
        $cells = $this->query("SELECT toDayOfWeek(YMD) AS d, toHour(YMDH) AS h FROM platform_statistics WHERE YMD >= '$from' AND YMD < '$to' GROUP BY d, h");

        $this->assertCount(7 * 24, $cells);
    }

    public function test_slices_add_up_to_the_day(): void
    {
        $pair = ['ecpm' => 2.5, 'trafficType' => 1, 'sellerCountries' => ['USA' => 0.7, 'CAN' => 0.3]];
        $day = [
            'YMD' => '2026-01-15', 'YMDH' => '2026-01-15 10:00:00', 'sspId' => 1, 'dspId' => 2, 'trafficType' => 1,
            'deviceType' => 1, 'country' => 'USA', 'requests' => 123457, 'bids' => 23457, 'wins' => 9999,
            'impressions' => 9999, 'clicks' => 31, 'sspSpend' => 17.3333, 'dspSpend' => 24.9999,
        ];
        mt_srand(7);

        $method = new ReflectionMethod(StatisticsSeeder::class, 'sliceRow');
        $slices = $method->invoke($this->app->make(StatisticsSeeder::class), $day, $pair, 6);

        $this->assertCount(6, $slices);
        foreach (['requests', 'bids', 'impressions', 'clicks'] as $count) {
            $this->assertSame($day[$count], array_sum(array_column($slices, $count)), $count);
        }
        foreach (['sspSpend', 'dspSpend'] as $money) {
            $this->assertEqualsWithDelta($day[$money], array_sum(array_column($slices, $money)), 0.00001, $money);
        }
        foreach ($slices as $slice) {
            $this->assertGreaterThanOrEqual($slice['impressions'], $slice['wins']);
            $this->assertLessThanOrEqual($slice['bids'], $slice['wins']);
        }
    }

    private function seedDemoSlices(): void
    {
        $this->app->make(ClickHouseSchemaService::class)->reloadDictionaries();
        config([StatisticsSeeder::SLICES_CONFIG_KEY => 6]);
        $this->seed(StatisticsSeeder::class);
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function query(string $sql): array
    {
        /** @var ClickHouseConnection $connection */
        $connection = DB::connection('clickhouse');

        return $connection->getClient()->select($sql)->rows();
    }

    private function normalized(string $name): string
    {
        return strtolower(preg_replace('/[^a-z0-9]/i', '', $name));
    }
}

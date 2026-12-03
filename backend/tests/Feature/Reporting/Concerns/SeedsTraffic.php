<?php

declare(strict_types=1);

namespace Tests\Feature\Reporting\Concerns;

use Exchange\Infrastructure\ClickHouse\ClickHouseSchemaService;
use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SettingsDsp;
use Exchange\Infrastructure\Persistence\Models\SettingsSsp;
use Exchange\Infrastructure\Persistence\Models\SspCompany;
use Illuminate\Support\Facades\DB;

/**
 * A small market for the traffic tests. Every account belongs to a company; the buyers have no revenue share, so
 * net profit = spend - payout.
 *
 *   Sky (seller, managed by Mia)     Apex (buyer, managed by Noor)     Beta (buyer)     Moon (seller, new in Nov)
 *   BrightBid = Bright Supply (seller) + Bright Demand (buyer)
 *
 * Rows (day, hour UTC, seller -> buyer, country, device, spend / payout, requests / bids / wins / impressions / clicks):
 *
 *   previous (Jun - Aug)
 *   P1 07-15 Wed 10  Sky -> Apex      USA 4   100 / 60   1000 / 500 / 300 / 280 / 10
 *   P2 08-20 Thu 11  Bright -> Beta   DEU 2    50 / 25    400 / 200 / 100 /  95 /  2
 *   current (Sep - Nov)
 *   C1 10-15 Thu 21  Sky -> Apex      USA 4   200 / 120  2000 / 1000 / 600 / 560 / 20
 *   C2 10-15 Thu 09  Sky -> Beta      DEU 2   100 / 70   1000 / 400 / 200 / 180 /  5
 *   C3 11-02 Mon 05  Moon -> Apex     FRA 3    50 / 60    500 / 100 /  50 /  45 /  1   (a loss)
 *   C4 11-10 Tue 12  Bright -> Beta   USA 2    80 / 40    800 / 300 / 100 /  90 /  2
 *   C5 10-20 Tue 12  Sky -> Bright    USA 4    60 / 30    600 / 200 / 100 /  95 /  3
 *   December
 *   D1 12-01 Tue 08  Sky -> Apex      USA 4    40 / 20    300 / 100 /  50 /  48 /  1
 */
trait SeedsTraffic
{
    protected SspCompany $sky;

    protected SspCompany $moon;

    protected SspCompany $brightSupply;

    protected DspCompany $apex;

    protected DspCompany $beta;

    protected DspCompany $brightDemand;

    /** @var array<string, int> company id by name (Sky, Moon, Apex, Beta, BrightBid) */
    protected array $companyIds = [];

    /** @var array<string, int> */
    protected array $managers = [];

    protected function seedTraffic(): void
    {
        foreach (['mia' => 'Mia', 'noor' => 'Noor'] as $key => $name) {
            $this->managers[$key] = DB::table('users')->insertGetId(['name' => $name, 'email' => "$key@example.test", 'role' => 'account-manager', 'created_at' => now(), 'updated_at' => now()]);
        }

        $this->sky = SspCompany::factory()->create(['name' => 'Sky Supply', 'account_manager_id' => $this->managers['mia']]);
        $this->moon = SspCompany::factory()->create(['name' => 'Moon Supply']);
        $this->brightSupply = SspCompany::factory()->create(['name' => 'Bright Supply']);
        $this->apex = DspCompany::factory()->create(['name' => 'Apex Demand', 'account_manager_id' => $this->managers['noor']]);
        $this->beta = DspCompany::factory()->create(['name' => 'Beta Demand']);
        $this->brightDemand = DspCompany::factory()->create(['name' => 'Bright Demand']);

        $sky = SettingsSsp::factory()->forCompany($this->sky)->create();
        $moon = SettingsSsp::factory()->forCompany($this->moon)->create();
        $bright = SettingsSsp::factory()->forCompany($this->brightSupply)->create();
        $apex = SettingsDsp::factory()->forCompany($this->apex)->revenueShare(0)->create();
        $beta = SettingsDsp::factory()->forCompany($this->beta)->revenueShare(0)->create();
        $brightBuyer = SettingsDsp::factory()->forCompany($this->brightDemand)->revenueShare(0)->create();

        $this->companyIds = [
            'Sky' => $this->company('Sky', [['ssp_companies', $this->sky->id]]),
            'Moon' => $this->company('Moon', [['ssp_companies', $this->moon->id]]),
            'Apex' => $this->company('Apex', [['dsp_companies', $this->apex->id]]),
            'Beta' => $this->company('Beta', [['dsp_companies', $this->beta->id]]),
            'BrightBid' => $this->company('BrightBid', [['ssp_companies', $this->brightSupply->id], ['dsp_companies', $this->brightDemand->id]]),
        ];

        $this->insertStatistics([
            $this->trafficRow('2026-07-15', 10, $sky, $apex, 'USA', 4, 100, 60, [1000, 500, 300, 280, 10]),
            $this->trafficRow('2026-08-20', 11, $bright, $beta, 'DEU', 2, 50, 25, [400, 200, 100, 95, 2]),
            $this->trafficRow('2026-10-15', 21, $sky, $apex, 'USA', 4, 200, 120, [2000, 1000, 600, 560, 20]),
            $this->trafficRow('2026-10-15', 9, $sky, $beta, 'DEU', 2, 100, 70, [1000, 400, 200, 180, 5]),
            $this->trafficRow('2026-11-02', 5, $moon, $apex, 'FRA', 3, 50, 60, [500, 100, 50, 45, 1]),
            $this->trafficRow('2026-11-10', 12, $bright, $beta, 'USA', 2, 80, 40, [800, 300, 100, 90, 2]),
            $this->trafficRow('2026-10-20', 12, $sky, $brightBuyer, 'USA', 4, 60, 30, [600, 200, 100, 95, 3]),
            $this->trafficRow('2026-12-01', 8, $sky, $apex, 'USA', 4, 40, 20, [300, 100, 50, 48, 1]),
        ]);
    }

    /**
     * @param  array{0: int, 1: int, 2: int, 3: int, 4: int}  $counts  requests, bids, wins, impressions, clicks
     * @return array<string, mixed>
     */
    protected function trafficRow(string $day, int $hour, SettingsSsp $ssp, SettingsDsp $dsp, string $country, int $device, float $spend, float $payout, array $counts): array
    {
        [$requests, $bids, $wins, $impressions, $clicks] = $counts;

        return [
            'YMD' => $day, 'YMDH' => sprintf('%s %02d:00:00', $day, $hour), 'sspId' => $ssp->id, 'dspId' => $dsp->id,
            'country' => $country, 'deviceType' => $device, 'dspSpend' => $spend, 'sspSpend' => $payout,
            'requests' => $requests, 'bids' => $bids, 'wins' => $wins, 'impressions' => $impressions, 'clicks' => $clicks,
        ];
    }

    /**
     * @param  list<array{0: string, 1: int}>  $accounts  table and account id
     */
    protected function company(string $name, array $accounts): int
    {
        $id = DB::table('companies')->insertGetId(['name' => $name, 'created_at' => now(), 'updated_at' => now()]);
        foreach ($accounts as [$table, $accountId]) {
            DB::table($table)->where('id', $accountId)->update(['company_id' => $id]);
        }
        $this->app->make(ClickHouseSchemaService::class)->reloadDictionaries();

        return $id;
    }

    /**
     * @return array<string, string>
     */
    protected function asExchange(): array
    {
        return ['X-Persona' => 'exchange'];
    }

    /**
     * @return array<string, string>
     */
    protected function asBuyer(DspCompany $company): array
    {
        return ['X-Persona' => 'buyer', 'X-Company-Id' => (string) $company->id];
    }

    /**
     * @return array<string, string>
     */
    protected function asSeller(SspCompany $company): array
    {
        return ['X-Persona' => 'seller', 'X-Company-Id' => (string) $company->id];
    }
}

<?php

namespace Database\Seeders;

use Exchange\Infrastructure\Persistence\Enums\CompanyStatus;
use Exchange\Infrastructure\Persistence\Enums\UserRole;
use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SettingsDsp;
use Exchange\Infrastructure\Persistence\Models\SettingsSsp;
use Exchange\Infrastructure\Persistence\Models\SspCompany;
use Exchange\Infrastructure\Persistence\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Fictional companies, endpoints and managers. All names are invented for the workshop.
 */
class ReferenceDataSeeder extends Seeder
{
    /**
     * @var array<int, array{0: string, 1: UserRole}>
     */
    private const array USERS = [
        ['Olivia Carter', UserRole::AccountManager],
        ['Liam Brooks', UserRole::AccountManager],
        ['Sofia Martinez', UserRole::AccountManager],
        ['Noah Bennett', UserRole::AccountManager],
        ['Emma Walsh', UserRole::BizdevManager],
        ['Lucas Grant', UserRole::BizdevManager],
        ['Mia Novak', UserRole::BizdevManager],
    ];

    /**
     * name, potential, status, country, integrated N months ago (null - never), lost N months ago (null - not lost)
     *
     * @var array<int, array{0: string, 1: ?string, 2: CompanyStatus, 3: string, 4: ?int, 5: ?int}>
     */
    private const array SSP_COMPANIES = [
        ['BlueOrbit Media', 'high', CompanyStatus::Active, 'USA', 20, null],
        ['Pixelwave Publishing', 'high', CompanyStatus::Active, 'GBR', 18, null],
        ['Vertex Sports', 'high', CompanyStatus::Active, 'USA', 10, null],
        ['StreamNest TV', 'high', CompanyStatus::Active, 'USA', 2, null],
        ['Appetite Games', 'medium', CompanyStatus::Active, 'DEU', 15, null],
        ['NorthPeak News', 'medium', CompanyStatus::Active, 'CAN', 12, null],
        ['Granite Finance Daily', 'medium', CompanyStatus::Active, 'GBR', 7, null],
        ['Lumen Apps', 'medium', CompanyStatus::Passive, 'FRA', 16, null],
        ['Harbor Mobile', 'medium', CompanyStatus::Lost, 'SGP', 14, 2],
        ['CloudCast Radio', 'low', CompanyStatus::Active, 'AUS', 9, null],
        ['Bytewise Studio', 'low', CompanyStatus::Active, 'UKR', 1, null],
        ['Echo Podcasts', 'low', CompanyStatus::Passive, 'USA', 11, null],
        ['Sunbeam Lifestyle', 'low', CompanyStatus::Lost, 'ESP', 13, 5],
        ['Kiwi Local', null, CompanyStatus::Unactivated, 'NZL', null, null],
    ];

    /**
     * @var array<int, array{0: string, 1: ?string, 2: CompanyStatus, 3: string, 4: ?int, 5: ?int}>
     */
    private const array DSP_COMPANIES = [
        ['Apex Demand', 'high', CompanyStatus::Active, 'USA', 22, null],
        ['BrightBid', 'high', CompanyStatus::Active, 'GBR', 19, null],
        ['Falcon Programmatic', 'high', CompanyStatus::Active, 'USA', 8, null],
        ['Kinetic Video Ads', 'high', CompanyStatus::Active, 'USA', 13, null],
        ['Cobalt DSP', 'medium', CompanyStatus::Active, 'DEU', 14, null],
        ['Delta Reach', 'medium', CompanyStatus::Active, 'FRA', 3, null],
        ['Ion Performance', 'medium', CompanyStatus::Active, 'POL', 2, null],
        ['Glide Media Buying', 'medium', CompanyStatus::Lost, 'NLD', 16, 3],
        ['Evergreen Ads', 'low', CompanyStatus::Active, 'CAN', 11, null],
        ['Jade Audience', 'low', CompanyStatus::Active, 'SGP', 9, null],
        ['Horizon Bidder', 'low', CompanyStatus::Passive, 'ISR', 12, null],
        ['Lattice Retail Media', null, CompanyStatus::Unactivated, 'BRA', null, null],
    ];

    /**
     * @var array<int, string>
     */
    private const array REGIONS = ['US_EAST', 'US_WEST', 'EU', 'APAC'];

    public function run(): void
    {
        mt_srand(2026);

        DB::table('swym_ai_deals')->insert([
            ['id' => 1, 'name' => 'SWYM Premium CTV', 'margin' => 15, 'created_at' => now(), 'updated_at' => now()],
            ['id' => 2, 'name' => 'SWYM Retail Audiences', 'margin' => 10, 'created_at' => now(), 'updated_at' => now()],
        ]);

        $users = collect(self::USERS)->map(fn (array $user): User => User::query()->create([
            'name' => $user[0],
            'email' => Str::slug($user[0], '.').'@workshop.test',
            'role' => $user[1],
        ]));
        $accountManagers = $users->filter(fn (User $user): bool => $user->role === UserRole::AccountManager)->values();
        $bizdevs = $users->filter(fn (User $user): bool => $user->role === UserRole::BizdevManager)->values();

        foreach (self::SSP_COMPANIES as $index => $data) {
            $company = SspCompany::query()->create($this->getCompanyAttributes($data, $index, $accountManagers->all(), $bizdevs->all()));
            $this->createSspEndpoints($company);
        }

        foreach (self::DSP_COMPANIES as $index => $data) {
            $company = DspCompany::query()->create($this->getCompanyAttributes($data, $index + 1, $accountManagers->all(), $bizdevs->all()));
            $this->createDspEndpoints($company);
        }
    }

    /**
     * Every 5th company has no account manager, so the reports contain "n/a" managers too.
     *
     * @param  array{0: string, 1: ?string, 2: CompanyStatus, 3: string, 4: ?int, 5: ?int}  $data
     * @param  array<int, User>  $accountManagers
     * @param  array<int, User>  $bizdevs
     * @return array<string, mixed>
     */
    private function getCompanyAttributes(array $data, int $index, array $accountManagers, array $bizdevs): array
    {
        [$name, $potential, $status, $country, $integratedMonthsAgo, $lostMonthsAgo] = $data;

        return [
            'name' => $name,
            'potential' => $potential,
            'status' => $status,
            'country' => $country,
            'account_manager_id' => $index % 5 === 4 ? null : $accountManagers[$index % count($accountManagers)]->id,
            'manager_id' => $bizdevs[$index % count($bizdevs)]->id,
            'integration_date' => $integratedMonthsAgo === null ? null : now()->subMonths($integratedMonthsAgo)->subDays(mt_rand(0, 20))->startOfDay(),
            'date_lost' => $lostMonthsAgo === null ? null : now()->subMonths($lostMonthsAgo)->subDays(mt_rand(0, 20))->startOfDay(),
        ];
    }

    private function createSspEndpoints(SspCompany $company): void
    {
        $integrations = [
            [],
            ['prebid' => true],
            ['vast' => true],
            ['prebid' => true, 'pow' => true],
            ['nimbus' => true],
            ['getpublica' => true],
        ];

        $count = mt_rand(1, 3);
        for ($i = 1; $i <= $count; $i++) {
            $region = self::REGIONS[mt_rand(0, count(self::REGIONS) - 1)];

            SettingsSsp::query()->create([
                'statname' => Str::slug($company->name, '_').'_'.strtolower($region).'_'.$i,
                'company_name' => $company->name,
                'region' => $region,
                ...$integrations[mt_rand(0, count($integrations) - 1)],
            ]);
        }
    }

    private function createDspEndpoints(DspCompany $company): void
    {
        $integrations = [[], [], ['use_prebid' => true], ['use_vast' => true]];

        $count = mt_rand(1, 2);
        for ($i = 1; $i <= $count; $i++) {
            $region = self::REGIONS[mt_rand(0, count(self::REGIONS) - 1)];

            SettingsDsp::query()->create([
                'keyname' => Str::slug($company->name, '_').'_'.strtolower($region).'_'.$i,
                'company_name' => $company->name,
                'region' => $region,
                'revenue_share' => [0, 0, 5, 10, 15][mt_rand(0, 4)],
                ...$integrations[mt_rand(0, count($integrations) - 1)],
            ]);
        }
    }
}

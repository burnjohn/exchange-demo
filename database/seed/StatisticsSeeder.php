<?php

namespace Database\Seeders;

use Exchange\Infrastructure\Persistence\Enums\CompanyStatus;
use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SettingsDsp;
use Exchange\Infrastructure\Persistence\Models\SettingsSsp;
use Exchange\Infrastructure\Persistence\Models\SspCompany;
use Carbon\Carbon;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Collection;
use Exchange\Infrastructure\ClickHouse\Models\PlatformStatistics;
use Exchange\Infrastructure\ClickHouse\ClickHouseSchemaService;
use Random\Engine\Mt19937;
use Random\Randomizer;

/**
 * Synthetic traffic between SSP and DSP endpoints for the last 14 months.
 *
 * The numbers are random but deterministic and follow a few business rules so that the reports look alive:
 * the spend depends on the company priority, grows or declines month to month, ramps up after the integration,
 * stops after the company is lost, drops on weekends and for passive companies.
 *
 * By default every trading pair gets one row a day: the golden snapshots are pinned to that data. The demo
 * (`workshop:setup`) sets more slices per day through the `workshop.statistics_slices_per_day` config value: the
 * day's spend is then split across several hours (busier in the evening) and device types, so the hourly chart
 * and the breakdowns look alive. Daily totals stay on the same scale.
 */
class StatisticsSeeder extends Seeder
{
    private const int MONTHS = 14;

    /**
     * Average DSP spend per company per day, USD.
     *
     * @var array<string, int>
     */
    private const array DAILY_SPEND_BY_POTENTIAL = [
        'high' => 2500,
        'medium' => 900,
        'low' => 250,
        '' => 100,
    ];

    /** Runtime config key that `workshop:setup` sets; 1 (the default) keeps the golden data unchanged. */
    public const string SLICES_CONFIG_KEY = 'workshop.statistics_slices_per_day';

    public function __construct(
        private readonly ClickHouseSchemaService $schemaService,
    ) {}

    public function run(): void
    {
        mt_srand(4242);

        $this->schemaService->reloadDictionaries();
        $this->schemaService->truncateStatistics();

        $pairs = $this->getTradingPairs();
        $start = CarbonImmutable::now()->subMonths(self::MONTHS)->startOfMonth();
        $end = CarbonImmutable::today();
        $slices = max(1, min(24, (int) config(self::SLICES_CONFIG_KEY, 1)));

        // ClickHouse limits the number of partitions (days) in one insert, so insert by months.
        for ($month = $start; $month->lte($end); $month = $month->addMonth()) {
            $rows = [];
            $lastDay = $month->endOfMonth()->min($end);

            for ($day = $month; $day->lte($lastDay); $day = $day->addDay()) {
                foreach ($pairs as $pair) {
                    $row = $this->makeRow($pair, $day, $start);
                    if ($row === null) {
                        continue;
                    }
                    foreach ($slices === 1 ? [$row] : $this->sliceRow($row, $pair, $slices) as $slice) {
                        $rows[] = $slice;
                    }
                }
            }

            if ($rows !== []) {
                PlatformStatistics::insertAssoc($rows);
            }

            $this->command?->getOutput()->writeln(sprintf('  %s: %d rows', $month->format('Y-m'), count($rows)));
        }
    }

    /**
     * Every DSP endpoint buys traffic from 3-6 random SSP endpoints.
     *
     * @return array<int, array<string, mixed>>
     */
    private function getTradingPairs(): array
    {
        /** @var Collection<int, SettingsSsp> $sspEndpoints */
        $sspEndpoints = SettingsSsp::query()->with('company')->orderBy('id')->get()
            ->filter(fn (SettingsSsp $endpoint): bool => $endpoint->company?->integration_date !== null)
            ->values();
        /** @var Collection<int, SettingsDsp> $dspEndpoints */
        $dspEndpoints = SettingsDsp::query()->with('company')->orderBy('id')->get()
            ->filter(fn (SettingsDsp $endpoint): bool => $endpoint->company?->integration_date !== null)
            ->values();

        $pairs = [];
        foreach ($dspEndpoints as $dspEndpoint) {
            /** @var DspCompany $dspCompany */
            $dspCompany = $dspEndpoint->company;
            $endpointsInCompany = $dspEndpoints->where('account_id', $dspCompany->id)->count();
            // Collection::shuffle() has no seed since Laravel 11, a seeded Randomizer keeps the data reproducible.
            $randomizer = new Randomizer(new Mt19937(mt_rand()));
            $sellers = collect($randomizer->shuffleArray($sspEndpoints->all()))->take(mt_rand(3, 6));
            $companyDailySpend = self::DAILY_SPEND_BY_POTENTIAL[$dspCompany->potential?->value ?? ''];

            foreach ($sellers as $sspEndpoint) {
                /** @var SspCompany $sspCompany */
                $sspCompany = $sspEndpoint->company;

                $pairs[] = [
                    'sspId' => $sspEndpoint->id,
                    'dspId' => $dspEndpoint->id,
                    'country' => $sspCompany->country,
                    'from' => $dspCompany->integration_date->max($sspCompany->integration_date),
                    'to' => $this->getMinDate($dspCompany->date_lost, $sspCompany->date_lost),
                    'isPassive' => $dspCompany->status === CompanyStatus::Passive || $sspCompany->status === CompanyStatus::Passive,
                    'dailySpend' => $companyDailySpend / $endpointsInCompany / $sellers->count() * $this->random(0.5, 1.5),
                    'monthlyGrowth' => $this->random(-0.03, 0.08),
                    'margin' => $this->random(0.18, 0.38),
                    'ecpm' => $sspEndpoint->vast ? $this->random(6, 12) : $this->random(0.8, 3),
                    'trafficType' => $sspEndpoint->vast ? 2 : 1,
                    'isApp' => mt_rand(0, 1),
                    'source' => strtolower(str_replace(' ', '', $sspCompany->name)).'.example',
                ];
            }
        }

        return $pairs;
    }

    /**
     * @param  array<string, mixed>  $pair
     * @return array<string, mixed>|null
     */
    private function makeRow(array $pair, CarbonImmutable $day, CarbonImmutable $start): ?array
    {
        if ($day->lt($pair['from']) || ($pair['to'] !== null && $day->gte($pair['to']))) {
            return null;
        }

        $rampUp = min(1, 0.2 + $pair['from']->diffInDays($day) / 30 * 0.8);
        $trend = (1 + $pair['monthlyGrowth']) ** $start->diffInMonths($day);
        $weekend = $day->isWeekend() ? 0.8 : 1;
        $passive = $pair['isPassive'] && $day->gt(CarbonImmutable::today()->subMonths(4)) ? 0.35 : 1;

        $dspSpend = round($pair['dailySpend'] * $rampUp * $trend * $weekend * $passive * $this->random(0.85, 1.15), 4);
        $sspSpend = round($dspSpend * (1 - $pair['margin'] * $this->random(0.95, 1.05)), 4);
        $impressions = (int) round($dspSpend / $pair['ecpm'] * 1000);
        $hour = mt_rand(0, 23);

        return [
            'YMD' => $day->toDateString(),
            'YMDH' => $day->setTime($hour, 0)->toDateTimeString(),
            'sspId' => $pair['sspId'],
            'dspId' => $pair['dspId'],
            'trafficType' => $pair['trafficType'],
            'deviceType' => mt_rand(1, 4),
            'requestType' => $pair['isApp'] ? 3 : 1,
            'isApp' => $pair['isApp'],
            'source' => $pair['source'],
            'siteAppName' => $pair['source'],
            'country' => $pair['country'],
            'requests' => $impressions * mt_rand(8, 20),
            'bids' => (int) round($impressions * $this->random(1.5, 3)),
            'wins' => $impressions,
            'impressions' => $impressions,
            'clicks' => (int) round($impressions * $this->random(0.001, 0.004)),
            'sspSpend' => $sspSpend,
            'dspSpend' => $dspSpend,
        ];
    }

    /**
     * Splits one day's row into rows for several distinct hours and random device types. The spend shares follow
     * an evening-peak curve with some noise; counts are derived from each slice's spend like in makeRow().
     *
     * @param  array<string, mixed>  $row
     * @param  array<string, mixed>  $pair
     * @return list<array<string, mixed>>
     */
    private function sliceRow(array $row, array $pair, int $slices): array
    {
        $randomizer = new Randomizer(new Mt19937(mt_rand()));
        $hours = array_slice($randomizer->shuffleArray(range(0, 23)), 0, $slices);
        sort($hours);

        $weights = array_map(fn (int $hour): float => (0.3 + 0.7 * (1 + cos(($hour - 20) / 24 * 2 * M_PI)) / 2) * $this->random(0.7, 1.3), $hours);
        $weightSum = array_sum($weights);
        $day = CarbonImmutable::parse($row['YMD']);

        $result = [];
        foreach ($hours as $i => $hour) {
            $share = $weights[$i] / $weightSum;
            $dspSpend = round($row['dspSpend'] * $share, 4);
            $impressions = (int) round($dspSpend / $pair['ecpm'] * 1000);

            $result[] = [
                ...$row,
                'YMDH' => $day->setTime($hour, 0)->toDateTimeString(),
                'deviceType' => mt_rand(1, 4),
                'requests' => $impressions * mt_rand(8, 20),
                'bids' => (int) round($impressions * $this->random(1.5, 3)),
                'wins' => $impressions,
                'impressions' => $impressions,
                'clicks' => (int) round($impressions * $this->random(0.001, 0.004)),
                'sspSpend' => round($row['sspSpend'] * $share, 4),
                'dspSpend' => $dspSpend,
            ];
        }

        return $result;
    }

    private function getMinDate(?Carbon $first, ?Carbon $second): ?Carbon
    {
        if ($first === null || $second === null) {
            return $first ?? $second;
        }

        return $first->min($second);
    }

    private function random(float $min, float $max): float
    {
        return $min + mt_rand() / mt_getrandmax() * ($max - $min);
    }
}

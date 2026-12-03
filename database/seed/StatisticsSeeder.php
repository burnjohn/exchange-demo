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

    /**
     * Countries a seller can add to its home country in the demo slices.
     *
     * @var list<string>
     */
    private const array COUNTRY_POOL = ['USA', 'GBR', 'DEU', 'FRA', 'CAN', 'AUS', 'IRL', 'NLD', 'POL', 'ESP', 'ITA', 'SGP', 'JPN', 'BRA', 'MEX'];

    /** Weights of a seller's countries, the home country first; a seller with fewer countries uses the first ones. */
    private const array COUNTRY_WEIGHTS = [0.55, 0.2, 0.15, 0.07, 0.03];

    /**
     * Device type code => weight, by traffic type (1 display, 2 video): 1 Mobile / tablet, 2 Desktop,
     * 3 Connected TV, 4 Phone.
     *
     * @var array<int, array<int, float>>
     */
    private const array DEVICE_WEIGHTS = [
        1 => [1 => 0.2, 2 => 0.3, 3 => 0.05, 4 => 0.45],
        2 => [1 => 0.1, 2 => 0.15, 3 => 0.55, 4 => 0.2],
    ];

    /** @var array<int, array<string, float>> */
    private array $sellerCountries = [];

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
                    'sellerCountries' => $this->sellerCountries($sspCompany->id, $sspCompany->country),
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
     * Splits one day's row into rows for several distinct hours. The spend shares follow an evening-peak curve with
     * some noise; money, requests, bids, impressions and clicks add up to the day's row. Each slice gets a device
     * and a country by weight, and wins between its impressions and its bids. The new draws come from their own
     * seeded Randomizer: the golden seed (one slice) never reaches this method.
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
        $shares = array_map(fn (float $weight): float => $weight / $weightSum, $weights);

        $counts = [];
        foreach (['requests', 'bids', 'impressions', 'clicks'] as $count) {
            $counts[$count] = $this->split((int) $row[$count], $shares);
        }
        $deviceWeights = self::DEVICE_WEIGHTS[$pair['trafficType']] ?? self::DEVICE_WEIGHTS[1];

        $result = [];
        $sspSpendLeft = $row['sspSpend'];
        $dspSpendLeft = $row['dspSpend'];
        foreach ($hours as $i => $hour) {
            $last = $i === array_key_last($hours);
            $sspSpend = $last ? round($sspSpendLeft, 4) : round($row['sspSpend'] * $shares[$i], 4);
            $dspSpend = $last ? round($dspSpendLeft, 4) : round($row['dspSpend'] * $shares[$i], 4);
            $sspSpendLeft -= $sspSpend;
            $dspSpendLeft -= $dspSpend;

            $impressions = $counts['impressions'][$i];
            $bids = $counts['bids'][$i];
            $wins = (int) round($impressions / $randomizer->getFloat(0.90, 0.98));

            $result[] = [
                ...$row,
                'YMDH' => $day->setTime($hour, 0)->toDateTimeString(),
                'deviceType' => $this->pickWeighted($randomizer, $deviceWeights),
                'country' => $this->pickWeighted($randomizer, $pair['sellerCountries'] ?? [$row['country'] => 1.0]),
                'requests' => $counts['requests'][$i],
                'bids' => $bids,
                'wins' => max($impressions, min($bids, $wins)),
                'impressions' => $impressions,
                'clicks' => $counts['clicks'][$i],
                'sspSpend' => $sspSpend,
                'dspSpend' => $dspSpend,
            ];
        }

        return $result;
    }

    /**
     * A seller's countries and their weights: two to five, the home country first and the largest. Chosen once per
     * seller from a Randomizer keyed by the seller id, so the global random stream is not touched.
     *
     * @return array<string, float>
     */
    private function sellerCountries(int $sellerId, string $home): array
    {
        if (isset($this->sellerCountries[$sellerId])) {
            return $this->sellerCountries[$sellerId];
        }

        $randomizer = new Randomizer(new Mt19937($sellerId));
        $others = array_values(array_diff(self::COUNTRY_POOL, [$home]));
        $countries = [$home, ...array_slice($randomizer->shuffleArray($others), 0, $randomizer->getInt(2, 5) - 1)];
        $weights = array_slice(self::COUNTRY_WEIGHTS, 0, count($countries));
        $sum = array_sum($weights);

        return $this->sellerCountries[$sellerId] = array_combine($countries, array_map(fn (float $w): float => $w / $sum, $weights));
    }

    /**
     * @param  array<int|string, float>  $weights
     */
    private function pickWeighted(Randomizer $randomizer, array $weights): int|string
    {
        $point = $randomizer->getFloat(0, array_sum($weights));
        foreach ($weights as $key => $weight) {
            $point -= $weight;
            if ($point < 0) {
                return $key;
            }
        }

        return array_key_last($weights);
    }

    /**
     * Splits a whole number by shares so that the parts add up to the total; the last part takes the remainder.
     *
     * @param  list<float>  $shares
     * @return list<int>
     */
    private function split(int $total, array $shares): array
    {
        $parts = [];
        $left = $total;
        foreach ($shares as $i => $share) {
            $part = $i === array_key_last($shares) ? $left : min($left, (int) floor($total * $share));
            $parts[] = $part;
            $left -= $part;
        }

        return $parts;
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

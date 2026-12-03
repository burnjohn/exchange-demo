<?php

declare(strict_types=1);

namespace Exchange\Domain\Insights;

use DateTimeImmutable;

/**
 * Anomaly insights (INS-01): a company's figure on one day against its own average of the days before. Pure: the
 * daily figures come from the by-company report; nothing here is a formula of a metric, only arithmetic over them.
 */
final class Anomalies
{
    public const string SPIKE = 'spike';

    public const string DROP = 'drop';

    /** The metrics an anomaly can be about (the by-company report's names). */
    public const array METRICS = ['dspSpend', 'sspSpend', 'netProfit'];

    /** Length of the baseline window, in days. */
    public const int BASELINE_DAYS = 28;

    /** A company is evaluated only when it traded on at least this many days of its window. */
    public const int MIN_TRADING_DAYS = 7;

    public const float DEFAULT_THRESHOLD = 50.0;

    public const float MIN_THRESHOLD = 10.0;

    public const float MAX_THRESHOLD = 500.0;

    /**
     * The baseline window of a day: the 28 days that end with it, so the window always holds the latest data the
     * statistics have.
     *
     * @param  string  $day  YYYY-MM-DD
     * @return array{from: string, to: string}
     */
    public static function baselineWindow(string $day): array
    {
        $d = new DateTimeImmutable($day);

        return [
            'from' => $d->modify('-'.(self::BASELINE_DAYS - 1).' days')->format('Y-m-d'),
            'to' => $d->format('Y-m-d'),
        ];
    }

    /**
     * @param  float  $value  the company's figure on the day
     * @param  list<float>  $window  its figure on each day of the baseline window that has data
     * @return array{baselineMean: float, changePercent: float, direction: string}|null null: not evaluated or no anomaly
     */
    public static function evaluate(float $value, array $window, float $threshold = self::DEFAULT_THRESHOLD): ?array
    {
        $tradingDays = count(array_filter($window, fn (float $v): bool => $v != 0.0));
        if ($tradingDays < self::MIN_TRADING_DAYS) {
            return null;
        }

        $mean = array_sum($window) / self::BASELINE_DAYS;
        if ($mean == 0.0) {
            return null;
        }

        $change = self::changePercent($value, $mean);
        if (abs($change) > $threshold) {
            return [
                'baselineMean' => round($mean, 2),
                'changePercent' => $change,
                'direction' => $change > 0 ? self::SPIKE : self::DROP,
            ];
        }

        return null;
    }

    /**
     * The change against the baseline, in percent of the larger of the two values: a spike and a drop of the same
     * size then read the same, and a day far above the usual does not flood the list with four-digit percents.
     */
    public static function changePercent(float $value, float $mean): float
    {
        return round(($value - $mean) / max(abs($value), abs($mean)) * 100, 1);
    }

    /**
     * Largest change first, then by company name.
     *
     * @param  list<array{name: string, changePercent: float}>  $items
     * @return list<array{name: string, changePercent: float}>
     */
    public static function order(array $items): array
    {
        usort($items, fn (array $a, array $b): int => ($b['changePercent'] <=> $a['changePercent']) ?: strcasecmp($a['name'], $b['name']));

        return $items;
    }
}

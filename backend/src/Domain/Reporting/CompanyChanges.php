<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

/**
 * "What changed": a company's net profit now against its own value in the previous period, sorted into a kind.
 * Pure: the figures are the by-company figures of the two windows; nothing here is a formula of the numbers.
 *
 * Order of the checks: turned loss-making, stopped, dropped, new, grew. A company is listed once, under the first
 * kind that fits, so "most urgent first" also decides the edge cases (a new company that is loss-making is Loss).
 */
final class CompanyChanges
{
    public const string LOSS = 'loss';

    public const string STOPPED = 'stopped';

    public const string DROPPED = 'dropped';

    public const string NEW = 'new';

    public const string GREW = 'grew';

    /** The kinds in list order. */
    public const array KINDS = [self::LOSS, self::STOPPED, self::DROPPED, self::NEW, self::GREW];

    /** A company dropped or grew when its net profit moved by at least this share of the previous value ... */
    public const float MIN_CHANGE_PERCENT = 3.0;

    /** ... and by at least this many dollars. */
    public const float MIN_CHANGE_DOLLARS = 1000.0;

    /**
     * @param  float  $netProfit  now
     * @param  float  $previous  in the previous period
     * @param  bool  $dealsNow  the company traded in the period (bought or sold something)
     * @param  bool  $dealsBefore  the company traded in the previous period
     */
    public static function kindOf(float $netProfit, float $previous, bool $dealsNow, bool $dealsBefore): ?string
    {
        if (! $dealsNow && ! $dealsBefore) {
            return null;
        }
        $now = round($netProfit, 2);
        $before = round($previous, 2);

        if ($now < 0.0 && $before >= 0.0) {
            return self::LOSS;
        }
        if ($dealsBefore && ! $dealsNow) {
            return self::STOPPED;
        }
        if (! $dealsBefore) {
            return self::NEW;
        }

        $change = round($now - $before, 2);
        if (self::moved($change, $before)) {
            return $change < 0.0 ? self::DROPPED : self::GREW;
        }

        return null;
    }

    /** At least 3 % of the previous value (any change from zero counts) and at least $1,000. */
    private static function moved(float $change, float $before): bool
    {
        if (abs($change) < self::MIN_CHANGE_DOLLARS) {
            return false;
        }

        // In cents, so that exactly 3 % counts.
        return $before == 0.0 || round(abs($change) * 100.0) * 100.0 >= self::MIN_CHANGE_PERCENT * round(abs($before) * 100.0);
    }

    /**
     * By kind, then by the absolute change in dollars (largest first), then by company name.
     *
     * @param  list<array{kind: string, name: string, netProfit: float, netProfitPrevious: float}>  $items
     * @return list<array{kind: string, name: string, netProfit: float, netProfitPrevious: float}>
     */
    public static function order(array $items): array
    {
        usort($items, function (array $a, array $b): int {
            return (array_search($a['kind'], self::KINDS, true) <=> array_search($b['kind'], self::KINDS, true))
                ?: (abs($b['netProfit'] - $b['netProfitPrevious']) <=> abs($a['netProfit'] - $a['netProfitPrevious']))
                ?: strcasecmp($a['name'], $b['name']);
        });

        return $items;
    }
}

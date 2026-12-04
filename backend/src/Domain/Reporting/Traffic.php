<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

use DateTimeImmutable;
use Exchange\Domain\Access\Persona;

/**
 * The rules of the traffic charts, without any query: which funnel steps a side has, how many of each weekday a
 * period holds, how the ranked lists fold into "Other", who the five largest companies of a month are, which money
 * metric a persona sees and what a device type is called. The statistics come in; plain arrays go out.
 */
final class Traffic
{
    /** `side` of a funnel: the whole exchange (or a manager), or one side of one company. */
    public const string SIDE_EXCHANGE = 'exchange';

    public const string SIDE_BUYER = 'buyer';

    public const string SIDE_SELLER = 'seller';

    /** The funnel steps are registry metrics (counts); a seller never has `wins`. */
    private const array STEPS = ['requests', 'bids', 'wins', 'impressions', 'clicks'];

    /** How many countries are listed before the rest is folded into "Other". */
    public const int COUNTRY_LIMIT = 8;

    /** The size of the group whose share of a side the concentration card shows. */
    public const int TOP_COMPANIES = 5;

    /** OpenRTB 2.5 device types. */
    private const array DEVICE_NAMES = [
        1 => 'Mobile / tablet',
        2 => 'Desktop',
        3 => 'Connected TV',
        4 => 'Phone',
        5 => 'Tablet',
        6 => 'Connected device',
        7 => 'Set-top box',
    ];

    /**
     * Registry metric names of the funnel of a side, in order.
     *
     * @return list<string>
     */
    public static function stepsOf(string $side): array
    {
        return $side === self::SIDE_SELLER
            ? array_values(array_diff(self::STEPS, ['wins']))
            : self::STEPS;
    }

    /** The money metric a persona sees: net profit, own spend or own revenue. */
    public static function moneyMetric(Persona $persona): string
    {
        return match ($persona) {
            Persona::Exchange => 'netProfit',
            Persona::Buyer => 'dspSpend',
            Persona::Seller => 'sspSpend',
        };
    }

    /**
     * How many of each weekday the days from..to hold, Monday first.
     *
     * @param  string  $from  YYYY-MM-DD
     * @param  string  $to  YYYY-MM-DD
     * @return list<int>
     */
    public static function daysPerWeekday(string $from, string $to): array
    {
        $counts = array_fill(0, 7, 0);
        $day = new DateTimeImmutable(substr($from, 0, 10));
        $end = new DateTimeImmutable(substr($to, 0, 10));
        // Whole weeks first, then the days that are left.
        $days = (int) $day->diff($end)->format('%r%a') + 1;
        if ($days <= 0) {
            return $counts;
        }
        $first = (int) $day->format('N') - 1;
        foreach (range(0, 6) as $i) {
            $counts[($first + $i) % 7] = intdiv($days, 7) + ($i < $days % 7 ? 1 : 0);
        }

        return $counts;
    }

    /**
     * The ranked list folded to the largest `$limit` rows: largest value first, ties by code. A code with no traffic
     * in the period (value 0) is not listed. Everything past the limit becomes "Other" (null when there is none).
     *
     * @param  array<int|string, array{value: float|int, previous: float|int}>  $rows  code => the measure now and before
     * @return array{list: list<array{code: int|string, value: float|int, previous: float|int}>, other: array{count: int, value: float|int, previous: float|int}|null}
     */
    public static function fold(array $rows, int $limit = self::COUNTRY_LIMIT): array
    {
        $ranked = [];
        foreach ($rows as $code => $row) {
            if ($row['value'] != 0) {
                $ranked[] = ['code' => $code, 'value' => $row['value'], 'previous' => $row['previous']];
            }
        }
        usort($ranked, static fn (array $a, array $b): int => [$b['value'], $a['code']] <=> [$a['value'], $b['code']]);

        $list = array_slice($ranked, 0, $limit);
        $rest = array_slice($ranked, $limit);
        if ($rest === []) {
            return ['list' => $list, 'other' => null];
        }

        return ['list' => $list, 'other' => [
            'count' => count($rest),
            'value' => array_sum(array_column($rest, 'value')),
            'previous' => array_sum(array_column($rest, 'previous')),
        ]];
    }

    /**
     * The `$count` largest companies of one side in one month: largest amount first, ties by the lower company id.
     * A company without an id (an unlinked account) ranks after the ones with an id on a tie.
     *
     * @template T of array{id: ?int, amount: float|int}
     *
     * @param  list<T>  $companies
     * @return list<T>
     */
    public static function largest(array $companies, int $count = self::TOP_COMPANIES): array
    {
        usort($companies, static fn (array $a, array $b): int => [$b['amount'], $a['id'] ?? PHP_INT_MAX] <=> [$a['amount'], $b['id'] ?? PHP_INT_MAX]);

        return array_slice($companies, 0, $count);
    }

    /**
     * The percent of a side's month held by its five largest companies. Only companies with money count: with
     * fewer than five they hold all of it (100); a month without money is 0.
     *
     * @param  list<array{id: ?int, amount: float|int}>  $companies
     */
    public static function topShare(array $companies, int $count = self::TOP_COMPANIES): float
    {
        $companies = array_values(array_filter($companies, static fn (array $c): bool => $c['amount'] > 0));
        $total = array_sum(array_column($companies, 'amount'));
        if ($total <= 0) {
            return 0.0;
        }
        if (count($companies) <= $count) {
            return 100.0;
        }

        return round(array_sum(array_column(self::largest($companies, $count), 'amount')) / $total * 100, 2);
    }

    /**
     * The last month that has ended, `YYYY-MM`: the month of `$to`, or the one before it while that month is still
     * running.
     */
    public static function lastFullMonth(string $to, DateTimeImmutable $today): string
    {
        $month = new DateTimeImmutable(substr($to, 0, 7).'-01');
        if ($month->modify('last day of this month') >= $today->setTime(0, 0)) {
            $month = $month->modify('-1 month');
        }

        return $month->format('Y-m');
    }

    /** OpenRTB 2.5 name of a device type; "Other device (<code>)" for a code the list does not know. */
    public static function deviceName(int $code): string
    {
        return self::DEVICE_NAMES[$code] ?? "Other device ({$code})";
    }

    /**
     * @return array<int, string> code => name, the `device-types` reference list
     */
    public static function deviceNames(): array
    {
        return self::DEVICE_NAMES;
    }
}

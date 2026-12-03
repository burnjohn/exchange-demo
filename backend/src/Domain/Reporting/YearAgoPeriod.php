<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

use DateTimeImmutable;

/**
 * The window a period is compared with in "same period last year": the same calendar dates one year earlier.
 *
 * Feb 29 is never invented or skipped: a date of Feb 29 moves to Feb 28 of the year before, and a period that ends on
 * the last day of February ends on the last day of February of the year before (Feb 2028 -> Feb 2027, Feb 2029 -> Feb
 * 2028). A period that ends today stays cut to the same days, as the dates are the same.
 */
final class YearAgoPeriod
{
    /**
     * @param  string  $from  YYYY-MM-DD (a time part is ignored)
     * @param  string  $to  YYYY-MM-DD
     * @return array{from: string, to: string}
     */
    public static function of(string $from, string $to): array
    {
        $end = new DateTimeImmutable(substr($to, 0, 10));

        return [
            'from' => self::yearBack(substr($from, 0, 10)),
            'to' => self::isLastDayOfFebruary($end) ? $end->modify('-1 year')->modify('last day of february')->format('Y-m-d') : self::yearBack($end->format('Y-m-d')),
        ];
    }

    /**
     * Both windows cut to the days the baseline has data for: the baseline starts on `$coveredFrom`, the period on the
     * same day one year later.
     *
     * @param  string  $periodTo  YYYY-MM-DD
     * @param  array{from: string, to: string}  $baseline  the year-ago period (from `of`)
     * @return array{period: array{from: string, to: string}, baseline: array{from: string, to: string}}
     */
    public static function cutTo(string $coveredFrom, string $periodFrom, string $periodTo, array $baseline): array
    {
        $coveredFrom = max($baseline['from'], substr($coveredFrom, 0, 10));
        $start = self::yearForward($coveredFrom);

        return [
            'period' => ['from' => min($start, substr($periodTo, 0, 10)), 'to' => substr($periodTo, 0, 10)],
            'baseline' => ['from' => $coveredFrom, 'to' => $baseline['to']],
        ];
    }

    private static function yearBack(string $date): string
    {
        $day = new DateTimeImmutable($date);

        return $day->format('m-d') === '02-29'
            ? $day->modify('-1 year')->modify('last day of february')->format('Y-m-d')
            : $day->modify('-1 year')->format('Y-m-d');
    }

    private static function yearForward(string $date): string
    {
        $day = new DateTimeImmutable($date);

        return $day->format('m-d') === '02-29'
            ? $day->modify('+1 year')->modify('last day of february')->format('Y-m-d')
            : $day->modify('+1 year')->format('Y-m-d');
    }

    private static function isLastDayOfFebruary(DateTimeImmutable $day): bool
    {
        return $day->format('n') === '2' && $day->format('j') === $day->format('t');
    }
}

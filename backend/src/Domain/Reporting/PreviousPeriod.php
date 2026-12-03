<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

use DateTimeImmutable;

/**
 * The window a period is compared with: the previous period of the same length.
 *
 * Whole calendar months (Sep 1 – Nov 30) compare with the same number of months before (Jun 1 – Aug 31). A period
 * that starts on the first of a month but does not end on a month's last day (it ends today, mid-month) compares
 * with the same start shifted back by the months it spans, cut to the same number of days. Any other period
 * compares with the days right before it.
 */
final class PreviousPeriod
{
    /**
     * @param  string  $from  YYYY-MM-DD (a time part is ignored)
     * @param  string  $to  YYYY-MM-DD
     * @return array{from: string, to: string}
     */
    public static function of(string $from, string $to): array
    {
        $start = new DateTimeImmutable(substr($from, 0, 10));
        $end = new DateTimeImmutable(substr($to, 0, 10));
        $days = (int) $start->diff($end)->days + 1;

        $firstOfMonth = $start->format('j') === '1';
        if ($firstOfMonth) {
            $months = ((int) $end->format('Y') - (int) $start->format('Y')) * 12 + (int) $end->format('n') - (int) $start->format('n') + 1;
            $previousStart = $start->modify("-{$months} months");
            $endsOnMonthEnd = $end->format('j') === $end->format('t');
            $previousEnd = $endsOnMonthEnd
                ? $previousStart->modify('+'.($months - 1).' months')->modify('last day of this month')
                : $previousStart->modify('+'.($days - 1).' days');

            return ['from' => $previousStart->format('Y-m-d'), 'to' => $previousEnd->format('Y-m-d')];
        }

        return [
            'from' => $start->modify("-{$days} days")->format('Y-m-d'),
            'to' => $start->modify('-1 day')->format('Y-m-d'),
        ];
    }
}

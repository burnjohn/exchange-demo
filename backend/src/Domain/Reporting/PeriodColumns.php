<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

use DateTimeImmutable;

/**
 * The period columns of a pivoted report: every month (`2026-09`), ISO week (`2026-36`) or day (`2026-09-01`)
 * the window touches, oldest first. A period without activity is a column of zeros, not a missing one.
 */
final class PeriodColumns
{
    private const array FORMATS = ['month' => 'Y-m', 'week' => 'o-W', 'day' => 'Y-m-d'];

    /**
     * @param  string  $grain  month, week or day
     * @return list<string>
     */
    public static function between(string $from, string $to, string $grain): array
    {
        $format = self::FORMATS[$grain] ?? throw new \InvalidArgumentException("Unknown date group: $grain");
        $day = new DateTimeImmutable(substr($from, 0, 10));
        $last = new DateTimeImmutable(substr($to, 0, 10));

        $periods = [];
        for (; $day <= $last; $day = $day->modify('+1 day')) {
            $periods[$day->format($format)] = true;
        }

        return array_keys($periods);
    }
}

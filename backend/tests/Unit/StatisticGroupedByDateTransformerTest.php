<?php

namespace Tests\Unit;

use Carbon\Carbon;
use Exchange\Infrastructure\ClickHouse\StatisticGroupedByDateTransformer;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class StatisticGroupedByDateTransformerTest extends TestCase
{
    /**
     * @param  array<int, string>  $expected
     */
    #[DataProvider('periodProvider')]
    public function test_list_of_dates_matches_the_date_column(string $from, string $to, string $column, array $expected): void
    {
        $dates = StatisticGroupedByDateTransformer::getListDates(Carbon::parse($from), Carbon::parse($to), $column);

        $this->assertSame($expected, $dates);
    }

    /**
     * @return array<string, array{0: string, 1: string, 2: string, 3: array<int, string>}>
     */
    public static function periodProvider(): array
    {
        return [
            'days' => ['2026-01-30', '2026-02-01', 'date', ['2026-01-30', '2026-01-31', '2026-02-01']],
            'months' => ['2025-12-15', '2026-02-01', 'dateMonth', ['2025-12', '2026-01', '2026-02']],
            'quarters' => ['2026-03-01', '2026-04-01', 'dateQuarter', ['2026-Q1', '2026-Q2']],
            // ISO week: 2026-01-01 belongs to the first week of 2026, 2025-12-29 too.
            'weeks across years' => ['2025-12-27', '2026-01-05', 'dateWeek', ['2025-52', '2026-01', '2026-02']],
        ];
    }
}

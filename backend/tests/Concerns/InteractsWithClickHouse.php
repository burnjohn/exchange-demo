<?php

namespace Tests\Concerns;

use Exchange\Infrastructure\ClickHouse\ClickHouseSchemaService;
use Exchange\Infrastructure\ClickHouse\Models\PlatformStatistics;

/**
 * Tests use the "workshop_test" ClickHouse database (see phpunit.xml).
 * It is recreated once per test run, the statistic tables are truncated before every test.
 *
 * MySQL data must be committed before the statistics are inserted: ClickHouse dictionaries read MySQL
 * through their own connection, so use DatabaseTruncation instead of RefreshDatabase.
 */
trait InteractsWithClickHouse
{
    private static bool $isClickHouseInstalled = false;

    protected function setUpClickHouse(): void
    {
        $schemaService = $this->app->make(ClickHouseSchemaService::class);

        if (! self::$isClickHouseInstalled) {
            $schemaService->install(fresh: true);
            self::$isClickHouseInstalled = true;
        }

        $schemaService->truncateStatistics();
    }

    /**
     * Reloads dictionaries (to see the MySQL data created by the test) and inserts the rows.
     *
     * @param  array<int, array<string, mixed>>  $rows
     */
    protected function insertStatistics(array $rows): void
    {
        $this->app->make(ClickHouseSchemaService::class)->reloadDictionaries();

        PlatformStatistics::insertAssoc(array_map(fn (array $row): array => $this->makeStatisticRow($row), $rows));
    }

    /**
     * @param  array<string, mixed>  $attributes
     * @return array<string, mixed>
     */
    protected function makeStatisticRow(array $attributes): array
    {
        $date = $attributes['YMD'] ?? '2026-01-15';

        return [
            'YMD' => $date,
            'YMDH' => $date.' 12:00:00',
            'sspId' => 0,
            'dspId' => 0,
            'impressions' => 1000,
            'sspSpend' => 0,
            'dspSpend' => 0,
            'inventoryId' => '',
            ...$attributes,
        ];
    }
}

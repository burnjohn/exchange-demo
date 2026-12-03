<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\ClickHouse;

use Exchange\Domain\Reporting\StatisticsTable;

final readonly class TableSelection
{
    /**
     * @param  bool  $resetTimezone  the monthly and yearly tables are kept in UTC, the request must not shift hours
     */
    public function __construct(
        public StatisticsTable $table,
        public bool $resetTimezone,
    ) {}
}

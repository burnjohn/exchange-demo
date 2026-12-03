<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\ClickHouse;

use Carbon\CarbonInterface;
use Exchange\Domain\Reporting\StatisticsTable;

/**
 * What the table choice depends on, as plain values (no legacy DTO).
 */
final readonly class TableRequest
{
    /**
     * @param  list<string>  $columns  requested columns: dimensions and metrics
     * @param  list<string>  $filterFields  fields the request filters by
     * @param  StatisticsTable|null  $pinned  the report reads this table or none (traffic: only the raw table has the hour)
     */
    public function __construct(
        public ?string $dateGroup,
        public array $columns,
        public array $filterFields,
        public ?CarbonInterface $dateFrom,
        public ?CarbonInterface $dateTo,
        public ?StatisticsTable $pinned = null,
    ) {}
}

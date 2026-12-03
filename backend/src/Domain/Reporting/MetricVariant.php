<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

/**
 * A named formula that replaces the default formula of a metric on some tables.
 * The only variants today are historical: Profit History (and the hourly rollup) never knew the SWYM deals.
 */
final readonly class MetricVariant
{
    /**
     * @param  list<StatisticsTable>  $tables
     */
    public function __construct(
        public string $name,
        public string $formula,
        public array $tables,
    ) {}

    public function appliesTo(StatisticsTable $table): bool
    {
        return in_array($table, $this->tables, true);
    }
}

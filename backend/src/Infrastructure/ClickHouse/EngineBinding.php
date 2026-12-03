<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\ClickHouse;

use Exchange\Domain\Reporting\StatisticsTable;
use Exchange\Infrastructure\ClickHouse\Models\ClickHouseBaseModel;

/**
 * The seam between the registry, the table selector and the query engine: the models ask a closure for their metric
 * expressions and the repository asks one for the table, and this binding supplies both at boot.
 */
final class EngineBinding
{
    public static function install(MetricCompiler $compiler, TableSelector $selector): void
    {
        ClickHouseBaseModel::resolveMetricsUsing(
            static fn (string $table): array => $compiler->compile(StatisticsTable::from($table)),
        );

        PlatformStatisticRepository::selectTableUsing(static function (?string $dateGroup, array $columns, array $filterFields, $dateFrom, $dateTo, ?string $pinned = null) use ($selector): array {
            $selection = $selector->select(new TableRequest($dateGroup, $columns, $filterFields, $dateFrom, $dateTo, $pinned === null ? null : StatisticsTable::from($pinned)));

            return ['table' => $selection->table->value, 'resetTimezone' => $selection->resetTimezone];
        });
    }
}

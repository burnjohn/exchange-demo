<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\ClickHouse;

use Exchange\Domain\Reporting\StatisticsTable;
use Modules\Statistic\Models\ClickHouseBaseModel;
use Modules\Statistic\Repositories\PlatformStatisticRepository;

/**
 * The seam between the registry, the table selector and the legacy statistics code. Legacy code may not import the new layers
 * (deptrac), so the models ask a closure for their metric expressions and this binding supplies it.
 * It disappears together with the legacy models.
 */
final class LegacyMetricBinding
{
    public static function install(MetricCompiler $compiler, TableSelector $selector): void
    {
        ClickHouseBaseModel::resolveMetricsUsing(
            static fn (string $table): array => $compiler->compile(StatisticsTable::from($table)),
        );

        PlatformStatisticRepository::selectTableUsing(static function (?string $dateGroup, array $columns, array $filterFields, $dateFrom, $dateTo) use ($selector): array {
            $selection = $selector->select(new TableRequest($dateGroup, $columns, $filterFields, $dateFrom, $dateTo));

            return ['table' => $selection->table->value, 'resetTimezone' => $selection->resetTimezone];
        });
    }
}

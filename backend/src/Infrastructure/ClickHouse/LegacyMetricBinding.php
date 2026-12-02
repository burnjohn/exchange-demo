<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\ClickHouse;

use Exchange\Domain\Reporting\StatisticsTable;
use Modules\Statistic\Models\ClickHouseBaseModel;

/**
 * The seam between the registry and the legacy statistics models. Legacy code may not import the new layers
 * (deptrac), so the models ask a closure for their metric expressions and this binding supplies it.
 * It disappears together with the legacy models.
 */
final class LegacyMetricBinding
{
    public static function install(MetricCompiler $compiler): void
    {
        ClickHouseBaseModel::resolveMetricsUsing(
            static fn (string $table): array => $compiler->compile(StatisticsTable::from($table)),
        );
    }
}

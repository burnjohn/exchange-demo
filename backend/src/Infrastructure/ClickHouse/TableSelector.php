<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\ClickHouse;

use Closure;
use Exchange\Domain\Reporting\MetricNotAvailable;
use Exchange\Domain\Reporting\MetricRegistry;
use Exchange\Domain\Reporting\StatisticsTable;
use Exchange\Infrastructure\ClickHouse\Models\PlatformStatistics;
use Exchange\Infrastructure\ClickHouse\Models\PlatformStatisticsEndpointHourly;
use Exchange\Infrastructure\ClickHouse\Models\PlatformStatisticsMonthly;
use Exchange\Infrastructure\ClickHouse\Models\PlatformStatisticsProfitHistory;
use Exchange\Infrastructure\ClickHouse\Models\PlatformStatisticsYearly;

/**
 * Chooses the statistics table a report is read from.
 *
 * The priority is the one the repository always had: the explicit history table, then the hourly rollup,
 * then the monthly or yearly table when the dates allow it, then the raw table. A table is taken only if it can
 * give every requested metric; otherwise the next table in the priority is tried. When no table can, the
 * request fails with {@see MetricNotAvailable} (HTTP 422), never with a database error.
 */
final class TableSelector
{
    /** Columns that exist on every table without being mapped. */
    private const array PHYSICAL = ['YMD', 'YMDH'];

    /** Date columns the monthly and yearly tables cannot split by. */
    private const array NOT_SUITABLE_DATE_COLUMNS = [
        'dateWeekWithTimeZoneSSP', 'dateTimeWithTimeZoneSSP', 'dateTimeWithTimeZoneDSP', 'dateWeekWithTimeZoneDSP',
        'dateTime', 'dateWeek', 'dateMonth', 'dateQuarter', 'dateYear', 'netProfit',
    ];

    /** @var Closure(StatisticsTable): list<string> */
    private readonly Closure $availableColumns;

    /**
     * @param  (Closure(StatisticsTable): list<string>)|null  $availableColumns  columns each table can map
     */
    public function __construct(
        private readonly MetricRegistry $registry = new MetricRegistry,
        ?Closure $availableColumns = null,
    ) {
        $this->availableColumns = $availableColumns ?? static fn (StatisticsTable $table): array => match ($table) {
            StatisticsTable::Platform => PlatformStatistics::getAvailableColumns(),
            StatisticsTable::Monthly => PlatformStatisticsMonthly::getAvailableColumns(),
            StatisticsTable::Yearly => PlatformStatisticsYearly::getAvailableColumns(),
            StatisticsTable::EndpointHourly => PlatformStatisticsEndpointHourly::getAvailableColumns(),
            StatisticsTable::ProfitHistory => PlatformStatisticsProfitHistory::getAvailableColumns(),
        };
    }

    /**
     * @throws MetricNotAvailable
     */
    public function select(TableRequest $request): TableSelection
    {
        $columns = $request->columns;
        $metrics = $this->requestedMetrics([...$columns, ...$request->filterFields]);

        if ($request->pinned !== null) {
            // The report chose its table: it either gives every metric or the request is refused, never rerouted.
            if (! $this->canGive($request->pinned, $metrics)) {
                throw MetricNotAvailable::forMetric($this->firstMissing($request->pinned, $metrics) ?? 'unknown', $request->pinned);
            }

            return new TableSelection($request->pinned, in_array($request->pinned, [StatisticsTable::Monthly, StatisticsTable::Yearly], true));
        }

        if ($request->dateGroup === 'history') {
            return $this->firstCapable([StatisticsTable::ProfitHistory, StatisticsTable::Platform], $metrics, $columns, StatisticsTable::ProfitHistory);
        }

        $candidates = [];

        // #1 the hourly rollup: the fastest, but it holds a limited number of columns
        if ($this->hourlyCanServe($request)) {
            $candidates[] = new TableSelection(StatisticsTable::EndpointHourly, false);
        }

        // #2 the monthly and yearly tables, when the dates (or the date grouping) allow it
        $aggregated = $this->aggregatedTable($request);
        if ($aggregated !== null) {
            $candidates[] = new TableSelection($aggregated, true);
        }

        // #3 the raw table
        $candidates[] = new TableSelection(StatisticsTable::Platform, false);

        foreach ($candidates as $candidate) {
            if ($this->canGive($candidate->table, $metrics)) {
                return $candidate;
            }
        }

        throw MetricNotAvailable::forMetric($this->firstMissing(StatisticsTable::Platform, $metrics));
    }

    /**
     * @param  list<string>  $names
     * @return list<string> request names of the registry metrics among them
     */
    private function requestedMetrics(array $names): array
    {
        return array_values(array_unique(array_filter($names, fn (string $name): bool => $this->registry->has($name))));
    }

    /**
     * @param  list<string>  $metrics
     */
    private function canGive(StatisticsTable $table, array $metrics): bool
    {
        return $this->firstMissing($table, $metrics) === null;
    }

    /**
     * @param  list<string>  $metrics
     */
    private function firstMissing(StatisticsTable $table, array $metrics): ?string
    {
        foreach ($metrics as $name) {
            if (! $this->registry->get($name)->isAvailableOn($table)) {
                return $name;
            }
        }

        return null;
    }

    /**
     * @param  list<StatisticsTable>  $tables
     * @param  list<string>  $metrics
     * @param  list<string>  $columns
     */
    private function firstCapable(array $tables, array $metrics, array $columns, StatisticsTable $preferred): TableSelection
    {
        foreach ($tables as $table) {
            if ($this->canGive($table, $metrics) && ($table === $preferred || $this->keepsDimensions($table, $preferred, $columns))) {
                return new TableSelection($table, false);
            }
        }

        // The preferred table cannot give a metric and no other table has the same dimensions.
        throw MetricNotAvailable::forMetric($this->firstMissing($preferred, $metrics) ?? 'unknown', $preferred);
    }

    /**
     * A fallback table may only replace the preferred one when it maps every dimension the preferred one mapped.
     *
     * @param  list<string>  $columns
     */
    private function keepsDimensions(StatisticsTable $candidate, StatisticsTable $preferred, array $columns): bool
    {
        $wanted = ($this->availableColumns)($preferred);
        $offered = ($this->availableColumns)($candidate);

        foreach ($columns as $column) {
            if ($this->registry->has($column)) {
                continue;
            }
            if (in_array($column, $wanted, true) && ! in_array($column, $offered, true)) {
                return false;
            }
        }

        return true;
    }

    private function hourlyCanServe(TableRequest $request): bool
    {
        $viewColumns = [...($this->availableColumns)(StatisticsTable::EndpointHourly), ...self::PHYSICAL];
        if (in_array('tmpColumn', $request->columns, true)) {
            $viewColumns[] = 'tmpColumn';
        }

        $columns = array_filter($request->columns, fn (string $item): bool => ! str_contains($item, "'") && ! str_contains($item, '0'));

        return array_diff($columns, $viewColumns) === [] && array_diff($request->filterFields, $viewColumns) === [];
    }

    private function aggregatedTable(TableRequest $request): ?StatisticsTable
    {
        $columns = array_filter($request->columns, fn (string $item): bool => ! str_contains($item, "'") && ! str_contains($item, '0'));
        $selected = array_values($columns);
        $group = $request->dateGroup;

        // if no date column is selected the target table depends on the selected dates interval
        if (array_intersect($selected, self::NOT_SUITABLE_DATE_COLUMNS) === [] && ! in_array($group, ['day', 'hour', 'week'], true)) {
            if ($request->dateFrom === null || $request->dateTo === null) {
                return null;
            }
            $interval = $request->dateTo->clone()->addDay()->diffAsCarbonInterval($request->dateFrom);
            if ($interval->years >= 1 && $interval->months === 0 && $interval->dayz === 0) {
                return StatisticsTable::Yearly;
            }
            if ($interval->months >= 1) {
                return StatisticsTable::Monthly;
            }

            return null;
        }

        // if a date column is selected the target table depends on the date aggregation type
        return match ($group) {
            'year' => StatisticsTable::Yearly,
            'quarter', 'month' => StatisticsTable::Monthly,
            default => null,
        };
    }
}

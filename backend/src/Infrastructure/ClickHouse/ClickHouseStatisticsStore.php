<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\ClickHouse;

use Exchange\Domain\Access\Persona;
use Exchange\Domain\Reporting\ReportDefinition;
use Exchange\Domain\Reporting\ReportRequest;
use Exchange\Domain\Reporting\StatisticsStore;
use Modules\Statistic\DTO\QueryFiltersDTO;
use Modules\Statistic\Services\StatisticService;
use Modules\Statistic\Transformers\StatisticGroupedByDateTransformer;

/**
 * Runs a validated report request on the ClickHouse statistics through the legacy query engine.
 * Names have been checked against the report definition; the engine still maps them to expressions
 * itself, so only allow-listed names get here.
 */
final class ClickHouseStatisticsStore implements StatisticsStore
{
    /** The weighted totals of the pivoted body are computed from these; a buyer or seller gets them stripped. */
    private const array PIVOT_BASE_METRICS = ['sspSpend', 'dspSpend', 'profit', 'netProfit'];

    public function __construct(private readonly StatisticService $statistics) {}

    public function run(ReportDefinition $report, ReportRequest $request, bool $complete = false): array
    {
        $dto = $this->toQuery($report, $request, $complete);
        $page = $this->statistics->getPlatformStatistics($dto);
        if ($report->pivoted) {
            $page = StatisticGroupedByDateTransformer::transform($page, $dto);
        }

        return $page->toArray();
    }

    private function toQuery(ReportDefinition $report, ReportRequest $request, bool $complete): QueryFiltersDTO
    {
        $columns = [...$request->dimensions, ...$request->metrics];
        if ($complete && $report->pivoted) {
            $columns = [...$columns, ...array_diff(self::PIVOT_BASE_METRICS, $columns)];
        }
        if ($report->columnOrder !== []) {
            $rank = array_flip($report->columnOrder);
            usort($columns, fn (string $a, string $b): int => ($rank[$a] ?? PHP_INT_MAX) <=> ($rank[$b] ?? PHP_INT_MAX));
        }

        $dto = (new QueryFiltersDTO)
            ->setDateFrom($request->dateFrom)
            ->setDateTo($request->dateTo)
            ->setDateFromComparison($request->dateFromComparison)
            ->setDateToComparison($request->dateToComparison)
            ->setComparison($request->comparison)
            ->setColumns($columns)
            ->setOrderField($request->orderField)
            ->setOrderDirection($request->orderDirection ?? 'desc')
            ->setPage($request->page)
            ->setPerPage($request->perPage)
            ->setCacheMinutes($request->cacheMinutes)
            ->setDateGroup($request->dateGroup)
            ->setAddHour(0);

        foreach ($request->filters as $filter) {
            $dto->addFilter($filter->name, $filter->operator, $filter->value);
        }
        if ($request->scope !== null) {
            // The actor's own company, by id. Always applied, whatever the request filtered on.
            $dto->addFilter($request->scope->side === Persona::Buyer ? 'dspCompanyId' : 'sspCompanyId', '=', $request->scope->companyId);
        }

        return $dto;
    }
}

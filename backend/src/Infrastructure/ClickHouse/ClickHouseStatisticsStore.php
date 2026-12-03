<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\ClickHouse;

use Exchange\Domain\Access\Persona;
use Exchange\Domain\Reporting\ReportDefinition;
use Exchange\Domain\Reporting\ReportRequest;
use Exchange\Domain\Reporting\Reports\ByCompany;
use Exchange\Domain\Reporting\Reports\EndpointPerformance;
use Exchange\Domain\Reporting\Reports\PlatformStatistics;
use Exchange\Domain\Reporting\StatisticsStore;
use Exchange\Infrastructure\ClickHouse\Query\StatisticsQuery;

/**
 * Runs a validated report request on the ClickHouse statistics through the query engine.
 * Names have been checked against the report definition; the engine still maps them to expressions
 * itself, so only allow-listed names get here.
 */
final class ClickHouseStatisticsStore implements StatisticsStore
{
    /** The weighted totals of the pivoted body are computed from these; RunReport strips what the actor may not see. */
    private const array PIVOT_BASE_METRICS = ['sspSpend', 'dspSpend', 'profit', 'netProfit'];

    public function __construct(
        private readonly StatisticService $statistics,
        private readonly ByCompanyStatistics $byCompany,
        private readonly EndpointPerformanceStatistics $endpoints,
    ) {}

    public function run(ReportDefinition $report, ReportRequest $request): array
    {
        if ($report->name === ByCompany::NAME) {
            return $this->byCompany->run($request, fn (ReportRequest $sub): array => $this->run(PlatformStatistics::definition(), $sub));
        }
        if ($report->name === EndpointPerformance::NAME) {
            return $this->endpoints->run($request, fn (ReportRequest $sub): array => $this->rows($report, $sub));
        }

        return $this->rows($report, $request);
    }

    /**
     * @return array<string, mixed> paginator envelope
     */
    private function rows(ReportDefinition $report, ReportRequest $request): array
    {
        $dto = $this->toQuery($report, $request);
        $page = $this->statistics->getPlatformStatistics($dto);
        if ($report->pivoted) {
            $page = StatisticGroupedByDateTransformer::transform($page, $dto);
        }

        return $page->toArray();
    }

    private function toQuery(ReportDefinition $report, ReportRequest $request): StatisticsQuery
    {
        $columns = [...$request->dimensions, ...$request->metrics];
        if ($report->pivoted) {
            $columns = [...$columns, ...array_diff(self::PIVOT_BASE_METRICS, $columns)];
        }
        if ($report->columnOrder !== []) {
            $rank = array_flip($report->columnOrder);
            usort($columns, fn (string $a, string $b): int => ($rank[$a] ?? PHP_INT_MAX) <=> ($rank[$b] ?? PHP_INT_MAX));
        }

        $dto = (new StatisticsQuery)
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

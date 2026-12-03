<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\ClickHouse;

use Closure;
use Exchange\Domain\Company\CompanyRepository;
use Exchange\Domain\Reporting\InvalidReportRequest;
use Exchange\Domain\Reporting\ReportFilter;
use Exchange\Domain\Reporting\ReportRequest;
use Exchange\Domain\Reporting\Reports\EndpointPerformance;
use Exchange\Domain\Reporting\Reports\EndpointPerformanceRows;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * The endpoint-performance body: one statistics query grouped by the endpoints of one side, then the rows are
 * shaped in the domain (idle endpoints dropped, order, Total row). The page carries the Total row in `totals`,
 * next to `data`, so that it covers every row and not only the current page.
 */
final class EndpointPerformanceStatistics
{
    /**
     * Read on every row, whatever the request asked for: idle endpoints are dropped and the default order is by
     * spend. AccessPolicy::strip removes from the rows what the request did not ask for.
     */
    private const array BASE_METRICS = ['impressions', 'sspSpend', 'dspSpend'];

    public function __construct(private readonly CompanyRepository $companies) {}

    /**
     * @param  Closure(ReportRequest): array<string, mixed>  $statistics  runs a plain (not pivoted) request, scope included
     * @return array<string, mixed> paginator envelope plus `totals`
     *
     * @throws InvalidReportRequest the request mixes supply and demand endpoints, or names no endpoint at all
     */
    public function run(ReportRequest $request, Closure $statistics): array
    {
        $demand = $this->isDemandSide($request);

        $page = $statistics(new ReportRequest(
            dateFrom: $request->dateFrom,
            dateTo: $request->dateTo,
            dimensions: $request->dimensions,
            metrics: array_values(array_unique([...$request->metrics, ...self::BASE_METRICS])),
            filters: $this->engineFilters($request->filters, $demand),
            cacheMinutes: $request->cacheMinutes,
            scope: $request->scope,
        ));

        $rows = EndpointPerformanceRows::withoutIdle(array_values($page['data'] ?? []));
        $rows = EndpointPerformanceRows::sort($rows, $request->orderField, $request->orderDirection ?? 'desc', $demand);
        $slice = array_slice($rows, ($request->page - 1) * $request->perPage, $request->perPage);

        return [
            ...(new LengthAwarePaginator($slice, count($rows), $request->perPage, $request->page, ['path' => '/']))->toArray(),
            'totals' => EndpointPerformanceRows::total($rows),
        ];
    }

    private function isDemandSide(ReportRequest $request): bool
    {
        $supply = array_intersect($request->dimensions, EndpointPerformance::SUPPLY_DIMENSIONS) !== [];
        $demand = array_intersect($request->dimensions, EndpointPerformance::DEMAND_DIMENSIONS) !== [];

        if ($supply === $demand) {
            throw new InvalidReportRequest(['dimensions' => [
                'Choose the endpoints of one side: supply (sspId, sspName) or demand (dspId, dspName).',
            ]]);
        }

        return $demand;
    }

    /**
     * The company filter selects the endpoints of a company on the side of the rows. The engine already narrows a
     * company-name filter to endpoint ids before the query (PlatformStatisticRepository::optimizeDto), so the
     * company id is handed over as that filter.
     *
     * @param  list<ReportFilter>  $filters
     * @return list<ReportFilter>
     */
    private function engineFilters(array $filters, bool $demand): array
    {
        $result = [];
        foreach ($filters as $filter) {
            if ($filter->name !== 'companyId') {
                $result[] = $filter;

                continue;
            }

            $ids = array_map('intval', (array) $filter->value);
            $names = [];
            foreach ($this->companies->companies() as $company) {
                if (in_array($company->id, $ids, true)) {
                    $names[] = $company->name;
                }
            }

            $exclude = in_array($filter->operator, ['!=', 'NOT IN'], true);
            $result[] = new ReportFilter($demand ? 'dspCompanyName' : 'sspCompanyName', $exclude ? 'NOT IN' : 'IN', $names);
        }

        return $result;
    }
}

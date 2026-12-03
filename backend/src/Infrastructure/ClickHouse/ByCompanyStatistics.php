<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\ClickHouse;

use Closure;
use Exchange\Domain\Company\CompanyRepository;
use Exchange\Domain\Reporting\ReportRequest;
use Exchange\Domain\Reporting\Reports\ByCompanyRows;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * The by-company body. Sold and bought are the sums of the same `sspSpend` and `dspSpend` metrics every other
 * report uses, grouped by account id; the company identity comes from MySQL by id. No formula lives here.
 */
final class ByCompanyStatistics
{
    private const array COLUMNS = ['sold', 'bought', 'netProfit'];

    public function __construct(private readonly CompanyRepository $companies) {}

    /**
     * @param  Closure(ReportRequest): array<string, mixed>  $platformStatistics  runs a platform-statistics request
     * @return array<string, mixed> paginator envelope
     */
    public function run(ReportRequest $request, Closure $platformStatistics): array
    {
        $sold = $this->bySide($request, $platformStatistics, 'sspCompanyId', 'sspSpend');
        $bought = $this->bySide($request, $platformStatistics, 'dspCompanyId', 'dspSpend');

        $supply = $this->companies->supplyAccounts();
        $demand = $this->companies->demandAccounts();
        $rows = ByCompanyRows::build(
            array_column(array_map(fn ($a): array => [$a->id, $a->companyId], $supply), 1, 0),
            array_column(array_map(fn ($a): array => [$a->id, $a->companyId], $demand), 1, 0),
            array_column(array_map(fn ($a): array => [$a->id, $a->name], $supply), 1, 0),
            array_column(array_map(fn ($a): array => [$a->id, $a->name], $demand), 1, 0),
            array_column(array_map(fn ($c): array => [$c->id, $c->name], $this->companies->companies()), 1, 0),
            $sold,
            $bought,
        );
        $rows = ByCompanyRows::sort($rows, $request->orderField, $request->orderDirection ?? 'desc');

        $wanted = array_values(array_intersect(self::COLUMNS, $request->metrics));
        $rows = array_map(
            fn (array $row): array => array_intersect_key($row, array_flip(['companyId', 'companyName', 'sides', ...$wanted])),
            $rows,
        );

        $page = array_slice($rows, ($request->page - 1) * $request->perPage, $request->perPage);

        return (new LengthAwarePaginator($page, count($rows), $request->perPage, $request->page, ['path' => '/']))->toArray();
    }

    /**
     * @param  Closure(ReportRequest): array<string, mixed>  $platformStatistics
     * @return array<int, array{spend: float, netProfit: float}> by account id
     */
    private function bySide(ReportRequest $request, Closure $platformStatistics, string $dimension, string $spend): array
    {
        $page = $platformStatistics(new ReportRequest(
            dateFrom: $request->dateFrom,
            dateTo: $request->dateTo,
            dimensions: [$dimension],
            metrics: [$spend, 'netProfit'],
            cacheMinutes: $request->cacheMinutes,
        ));

        $sums = [];
        foreach ($page['data'] ?? [] as $row) {
            $sums[(int) $row[$dimension]] = ['spend' => (float) $row[$spend], 'netProfit' => (float) $row['netProfit']];
        }

        return $sums;
    }
}

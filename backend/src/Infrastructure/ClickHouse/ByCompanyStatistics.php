<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\ClickHouse;

use Closure;
use Exchange\Domain\Access\Persona;
use Exchange\Domain\Company\CompanyRepository;
use Exchange\Domain\Reporting\MetricRegistry;
use Exchange\Domain\Reporting\MetricUnit;
use Exchange\Domain\Reporting\PeriodColumns;
use Exchange\Domain\Reporting\PreviousPeriod;
use Exchange\Domain\Reporting\ReportFilter;
use Exchange\Domain\Reporting\ReportRequest;
use Exchange\Domain\Reporting\Reports\ByCompany;
use Exchange\Domain\Reporting\Reports\ByCompanyRows;
use Exchange\Domain\Reporting\Reports\CompanyUniverse;
use Exchange\Domain\Reporting\Reports\SideFact;
use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SspCompany;
use Illuminate\Pagination\LengthAwarePaginator;

/**
 * The by-company body. Every number is a registry metric over the same statistics every other report reads:
 *
 *  - Without a company, side, endpoint or counterpart grouping (the Total, a cabinet) the statistics engine answers
 *    directly, so ratios (margin, CPM) come from sums and a cabinet is filtered to its own account.
 *  - Otherwise the engine gives per-account sums (sold from the supply side, bought from the demand side), grouped
 *    finer when asked (period, endpoint, other side's account), and {@see ByCompanyRows} puts them under companies
 *    by id from MySQL. No formula lives here.
 *
 * The comparison is the same request over the previous window of equal length.
 */
final class ByCompanyStatistics
{
    public function __construct(
        private readonly CompanyRepository $companies,
        private readonly MetricRegistry $registry,
    ) {}

    /**
     * @param  Closure(ReportRequest): array<string, mixed>  $engine  runs a platform-statistics request
     * @return array<string, mixed> paginator envelope
     */
    public function run(ReportRequest $request, Closure $engine): array
    {
        $periodDimension = null;
        foreach ($request->dimensions as $dimension) {
            if (isset(ByCompany::PERIOD_DIMENSIONS[$dimension])) {
                $periodDimension = $dimension;
            }
        }
        $grain = $periodDimension === null ? null : ($request->dateGroup ?? ByCompany::PERIOD_DIMENSIONS[$periodDimension]);
        $grouping = array_values(array_diff($request->dimensions, array_keys(ByCompany::PERIOD_DIMENSIONS)));
        // The loss-making filter alone does not make a Total per company: the Total ignores it.
        $filters = $request->filters;
        $narrowing = array_filter($filters, fn (ReportFilter $f): bool => $f->name !== 'netProfit');

        $own = $request->scope !== null && array_intersect($request->metrics, ['netBoughtSold']) !== [];
        $perCompany = $grouping !== [] || $narrowing !== [] || $own;

        $comparison = null;
        if ($request->comparison) {
            $comparison = $request->dateFromComparison !== null && $request->dateToComparison !== null
                ? ['from' => $request->dateFromComparison, 'to' => $request->dateToComparison]
                : PreviousPeriod::of($request->dateFrom, $request->dateTo);
        }

        $rows = $perCompany
            ? $this->perCompany($request, $engine, $grouping, $filters, $grain, $comparison)
            : $this->total($request, $engine, $grain, $comparison);

        $page = array_slice($rows, ($request->page - 1) * $request->perPage, $request->perPage);

        return (new LengthAwarePaginator($page, count($rows), $request->perPage, $request->page, ['path' => '/']))->toArray();
    }

    // The Total and the cabinets: the engine answers --------------------------------------------------------------

    /**
     * @param  array{from: string, to: string}|null  $comparison
     * @return list<array<string, mixed>>
     */
    private function total(ReportRequest $request, Closure $engine, ?string $grain, ?array $comparison): array
    {
        $metrics = $request->metrics;
        $row = [];

        if ($grain !== null) {
            $column = $this->grainColumn($grain);
            $byPeriod = [];
            foreach ($this->engineRows($engine, $request, $request->dateFrom, $request->dateTo, [$column]) as $engineRow) {
                $byPeriod[(string) $engineRow[$column]] = $engineRow;
            }
            foreach ($metrics as $metric) {
                foreach (PeriodColumns::between($request->dateFrom, $request->dateTo, $grain) as $period) {
                    $row["{$period}__{$metric}"] = $this->number($metric, $byPeriod[$period][$metric] ?? null);
                }
            }
        }
        if ($grain === null || $comparison !== null) {
            $now = $this->engineRows($engine, $request, $request->dateFrom, $request->dateTo, [])[0] ?? [];
            foreach ($metrics as $metric) {
                $row[$metric] = $this->number($metric, $now[$metric] ?? null);
            }
        }
        if ($comparison !== null) {
            $before = $this->engineRows($engine, $request, $comparison['from'], $comparison['to'], [])[0] ?? [];
            foreach ($metrics as $metric) {
                $row["{$metric}Comparison"] = $this->number($metric, $before[$metric] ?? null);
            }
        }

        return [$row];
    }

    /**
     * @param  list<string>  $columns
     * @return list<array<string, mixed>>
     */
    private function engineRows(Closure $engine, ReportRequest $request, string $from, string $to, array $columns): array
    {
        $page = $engine(new ReportRequest(
            dateFrom: $from,
            dateTo: $to,
            dimensions: $columns,
            metrics: $request->metrics,
            cacheMinutes: $request->cacheMinutes,
            scope: $request->scope,
        ));

        return array_values($page['data'] ?? []);
    }

    /** A sum is 0 when there was nothing to sum, a ratio is null; the engine's text and NaN become numbers or null. */
    private function number(string $metric, mixed $value): int|float|null
    {
        $unit = $this->registry->get($metric)->unit;
        $number = is_numeric($value) && is_finite((float) $value) ? (float) $value : null;

        return match ($unit) {
            MetricUnit::Money => round($number ?? 0.0, 2),
            MetricUnit::Count => (int) ($number ?? 0),
            default => $number,
        };
    }

    // One row per company, side, endpoint or counterpart: per-account sums, put under companies by id ---------------

    /**
     * @param  list<string>  $grouping
     * @param  list<ReportFilter>  $filters
     * @param  array{from: string, to: string}|null  $comparison
     * @return list<array<string, mixed>>
     */
    private function perCompany(ReportRequest $request, Closure $engine, array $grouping, array $filters, ?string $grain, ?array $comparison): array
    {
        $universe = $this->universe();
        $only = null;
        if ($request->scope !== null) {
            $only = $universe->keyOfAccount($request->scope->side === Persona::Buyer ? SideFact::BUYER : SideFact::SELLER, $request->scope->companyId);
            if ($only === null) {
                return [];
            }
        }

        $groups = ByCompanyRows::groups($universe, $this->facts($universe, $engine, $request, $request->dateFrom, $request->dateTo, $grouping, $filters, $grain), $grouping, $filters, $only);
        $against = $comparison === null ? null : ByCompanyRows::groups(
            $universe, $this->facts($universe, $engine, $request, $comparison['from'], $comparison['to'], $grouping, $filters, null), $grouping, $filters, $only,
        );
        $periods = $grain === null ? null : PeriodColumns::between($request->dateFrom, $request->dateTo, $grain);

        return ByCompanyRows::rows($groups, $against, $request->metrics, $periods, $this->registry, $request->orderField, $request->orderDirection ?? 'desc');
    }

    /**
     * @param  list<string>  $grouping
     * @param  list<ReportFilter>  $filters
     * @return list<SideFact>
     */
    private function facts(CompanyUniverse $universe, Closure $engine, ReportRequest $request, string $from, string $to, array $grouping, array $filters, ?string $grain): array
    {
        $byEndpoint = array_intersect($grouping, ByCompany::ENDPOINT_DIMENSIONS) !== [];
        $byCounterpart = array_intersect($grouping, ByCompany::COUNTERPART_DIMENSIONS) !== [];
        $grainColumn = $grain === null ? null : $this->grainColumn($grain);

        // A drill-down of one company reads only its accounts.
        $companyIds = [];
        foreach ($filters as $filter) {
            if ($filter->name === 'companyId' && in_array($filter->operator, ['=', 'IN'], true)) {
                $companyIds = array_map('intval', (array) $filter->value);
            }
        }

        $facts = [];
        foreach ([SideFact::SELLER, SideFact::BUYER] as $side) {
            $seller = $side === SideFact::SELLER;
            $account = $seller ? 'sspCompanyId' : 'dspCompanyId';
            $spend = $seller ? 'sspSpend' : 'dspSpend';

            $columns = [$account];
            if ($grainColumn !== null) {
                $columns[] = $grainColumn;
            }
            if ($byEndpoint) {
                array_push($columns, $seller ? 'sspId' : 'dspId', $seller ? 'sspEndpointRegion' : 'dspEndpointRegion', $seller ? 'sspIntegration' : 'dspIntegration');
            }
            if ($byCounterpart) {
                $columns[] = $seller ? 'dspCompanyId' : 'sspCompanyId';
            }

            $narrow = [];
            if ($companyIds !== []) {
                $accounts = $universe->accountsOf($side, $companyIds);
                if ($accounts === []) {
                    continue;
                }
                $narrow[] = new ReportFilter($account, 'IN', $accounts);
            }

            // Besides the sums: what a ratio is weighted by, and the ratio itself, per account and grouping.
            $metrics = [$spend, 'profit', 'netProfit'];
            $weights = [];
            foreach ($request->metrics as $name) {
                $ratio = SideFact::RATIO_WEIGHTS[$name] ?? null;
                if ($ratio !== null && in_array($side, $ratio['sides'], true)) {
                    $weights[$name] = $ratio['weight'];
                    array_push($metrics, $name, $ratio['weight']);
                } elseif ($name === 'impressions') {
                    $metrics[] = 'impressions';
                }
            }

            $page = $engine(new ReportRequest(
                dateFrom: $from,
                dateTo: $to,
                dimensions: $columns,
                metrics: array_values(array_unique($metrics)),
                filters: $narrow,
                cacheMinutes: $request->cacheMinutes,
            ));

            foreach ($page['data'] ?? [] as $row) {
                $facts[] = new SideFact(
                    side: $side,
                    accountId: (int) $row[$account],
                    spend: (float) $row[$spend],
                    profit: (float) $row['profit'],
                    netProfit: (float) $row['netProfit'],
                    period: $grainColumn === null ? null : (string) $row[$grainColumn],
                    endpointId: $byEndpoint ? (int) $row[$seller ? 'sspId' : 'dspId'] : null,
                    endpointRegion: $byEndpoint ? (string) $row[$seller ? 'sspEndpointRegion' : 'dspEndpointRegion'] : null,
                    endpointProtocol: $byEndpoint ? (string) $row[$seller ? 'sspIntegration' : 'dspIntegration'] : null,
                    counterpartAccountId: $byCounterpart ? (int) $row[$seller ? 'dspCompanyId' : 'sspCompanyId'] : null,
                    impressions: (float) ($row['impressions'] ?? 0),
                    ratios: $this->ratiosOf($row, $weights),
                );
            }
        }

        return $facts;
    }

    /**
     * @param  array<string, mixed>  $row
     * @param  array<string, string>  $weights  ratio name => weight metric
     * @return array<string, array{value: float, weight: float}>
     */
    private function ratiosOf(array $row, array $weights): array
    {
        $ratios = [];
        foreach ($weights as $name => $weight) {
            $ratios[$name] = ['value' => is_numeric($row[$name] ?? null) ? (float) $row[$name] : 0.0, 'weight' => (float) ($row[$weight] ?? 0)];
        }

        return $ratios;
    }

    private function universe(): CompanyUniverse
    {
        $supply = $this->companies->supplyAccounts();
        $demand = $this->companies->demandAccounts();

        return new CompanyUniverse(
            array_column(array_map(fn ($a): array => [$a->id, $a->companyId], $supply), 1, 0),
            array_column(array_map(fn ($a): array => [$a->id, $a->companyId], $demand), 1, 0),
            array_column(array_map(fn ($a): array => [$a->id, $a->name], $supply), 1, 0),
            array_column(array_map(fn ($a): array => [$a->id, $a->name], $demand), 1, 0),
            array_column(array_map(fn ($c): array => [$c->id, $c->name], $this->companies->companies()), 1, 0),
            SspCompany::query()->pluck('account_manager_id', 'id')->map(fn ($id): ?int => $id === null ? null : (int) $id)->all(),
            DspCompany::query()->pluck('account_manager_id', 'id')->map(fn ($id): ?int => $id === null ? null : (int) $id)->all(),
        );
    }

    private function grainColumn(string $grain): string
    {
        return ['month' => 'dateMonth', 'week' => 'dateWeek', 'day' => 'date'][$grain];
    }
}

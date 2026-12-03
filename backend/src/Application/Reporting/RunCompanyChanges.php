<?php

declare(strict_types=1);

namespace Exchange\Application\Reporting;

use Exchange\Domain\Access\Actor;
use Exchange\Domain\Reporting\CompanyChanges;
use Exchange\Domain\Reporting\PreviousPeriod;
use Exchange\Domain\Reporting\ReportCatalog;
use Exchange\Domain\Reporting\ReportFilter;
use Exchange\Domain\Reporting\ReportRequest;
use Exchange\Domain\Reporting\Reports\ByCompany;
use Exchange\Domain\Reporting\StatisticsStore;
use Exchange\Domain\Reporting\YearAgoPeriod;

/**
 * `POST /reports/company-changes`: what moved against the previous period, or against the same dates one year earlier
 * (`compare=year`). Exchange only (margin stays inside the exchange). Both windows are the by-company report, so a
 * company's figures here equal its row there; the links of today are used for both periods. When the year-ago period
 * has deals for only part of its days, both windows are cut to the covered days (`coveredFrom`).
 */
final class RunCompanyChanges
{
    public const string PREVIOUS = 'previous';

    public const string YEAR = 'year';

    private const array COMPANY = ['companyId', 'companyName', 'companySides'];

    public function __construct(
        private readonly StatisticsStore $store,
        private readonly ReportCatalog $catalog,
    ) {}

    /**
     * @param  string  $from  YYYY-MM-DD
     * @param  string  $to  YYYY-MM-DD
     * @param  string  $compare  `previous` or `year`
     * @return array{previousPeriod: array{from: string, to: string, hasData: bool}, compare: string, coveredFrom?: string, counts: array<string, int>, items: list<array<string, mixed>>}
     *
     * @throws CompanyChangesNotAllowed a buyer or seller asked
     */
    public function handle(Actor $actor, string $from, string $to, ?int $manager = null, ?string $kind = null, string $compare = self::PREVIOUS): array
    {
        if (! $actor->isExchange()) {
            throw CompanyChangesNotAllowed::forPersona($actor->persona->value);
        }

        $coveredFrom = null;
        if ($compare === self::YEAR) {
            $previous = YearAgoPeriod::of($from, $to);
            $first = $this->firstDealDay($previous['from'], $previous['to']);
            if ($first !== null && $first > $previous['from']) {
                $cut = YearAgoPeriod::cutTo($first, $from, $to, $previous);
                [$from, $previous, $coveredFrom] = [$cut['period']['from'], $cut['baseline'], $cut['baseline']['from']];
            }
        } else {
            $compare = self::PREVIOUS;
            $previous = PreviousPeriod::of($from, $to);
        }
        $now = $this->byCompany($from, $to, $manager);
        $before = $this->byCompany($previous['from'], $previous['to'], $manager);

        $items = [];
        foreach ($now as $id => $row) {
            $was = $before[$id] ?? $row['empty'];
            $found = CompanyChanges::kindOf($row['netProfit'], $was['netProfit'], $row['deals'], $was['deals']);
            if ($found === null) {
                continue;
            }
            $items[] = [
                'companyId' => $id,
                'name' => $row['name'],
                'sides' => $row['sides'],
                'kind' => $found,
                'netProfit' => $row['netProfit'],
                'netProfitPrevious' => $was['netProfit'],
                'bought' => $row['bought'],
                'boughtPrevious' => $row['bought'] === null ? null : $was['bought'],
                'sold' => $row['sold'],
                'soldPrevious' => $row['sold'] === null ? null : $was['sold'],
            ];
        }
        $items = CompanyChanges::order($items);

        $counts = array_fill_keys(CompanyChanges::KINDS, 0);
        foreach ($items as $item) {
            $counts[$item['kind']]++;
        }

        $items = $this->withDealDates($items, $from, $to, $previous);

        return [
            'previousPeriod' => [...$previous, 'hasData' => array_filter($before, fn (array $r): bool => $r['deals']) !== []],
            'compare' => $compare,
            ...($coveredFrom === null ? [] : ['coveredFrom' => $coveredFrom]),
            'counts' => $counts,
            'items' => $kind === null ? $items : array_values(array_filter($items, fn (array $i): bool => $i['kind'] === $kind)),
        ];
    }

    /**
     * @return array<int, array{name: string, sides: list<string>, netProfit: float, bought: ?float, sold: ?float, deals: bool, empty: array{netProfit: float, bought: ?float, sold: ?float, deals: bool}}>
     */
    private function byCompany(string $from, string $to, ?int $manager): array
    {
        $page = $this->store->run($this->catalog->get(ByCompany::NAME), new ReportRequest(
            dateFrom: $from,
            dateTo: $to,
            dimensions: self::COMPANY,
            metrics: ['netProfit', 'dspSpend', 'sspSpend'],
            filters: $manager === null ? [] : [new ReportFilter('accountManagerId', '=', $manager)],
        ));

        $companies = [];
        foreach ($page['data'] ?? [] as $row) {
            if ($row['companyId'] === null) {
                continue; // an account without a company has no id to link to
            }
            $bought = $row['dspSpend'] === null ? null : (float) $row['dspSpend'];
            $sold = $row['sspSpend'] === null ? null : (float) $row['sspSpend'];
            $companies[(int) $row['companyId']] = [
                'name' => (string) $row['companyName'],
                'sides' => array_values(array_filter(explode(',', (string) $row['companySides']))),
                'netProfit' => (float) $row['netProfit'],
                'bought' => $bought,
                'sold' => $sold,
                'deals' => ($bought ?? 0.0) > 0.0 || ($sold ?? 0.0) > 0.0,
                'empty' => ['netProfit' => 0.0, 'bought' => $bought === null ? null : 0.0, 'sold' => $sold === null ? null : 0.0, 'deals' => false],
            ];
        }

        return $companies;
    }

    /**
     * The first day with a deal on the exchange inside the window (any company, whatever the manager), or null.
     */
    private function firstDealDay(string $from, string $to): ?string
    {
        $page = $this->store->run($this->catalog->get(ByCompany::NAME), new ReportRequest(
            dateFrom: $from,
            dateTo: $to,
            dimensions: ['date'],
            metrics: ['dspSpend', 'sspSpend'],
            dateGroup: 'day',
        ));

        $first = null;
        foreach ($page['data'] ?? [] as $row) {
            foreach ($row as $key => $value) {
                if (is_string($key) && preg_match('/^(\d{4}-\d{2}-\d{2})__(dspSpend|sspSpend)$/', $key, $m) === 1 && (float) $value > 0.0 && ($first === null || $m[1] < $first)) {
                    $first = $m[1];
                }
            }
        }

        return $first;
    }

    /**
     * The date of the first deal of a new company and of the last deal of one that stopped.
     *
     * @param  list<array<string, mixed>>  $items
     * @param  array{from: string, to: string}  $previous
     * @return list<array<string, mixed>>
     */
    private function withDealDates(array $items, string $from, string $to, array $previous): array
    {
        $first = $this->dealDays(array_column(array_filter($items, fn (array $i): bool => $i['kind'] === CompanyChanges::NEW), 'companyId'), $from, $to);
        $last = $this->dealDays(array_column(array_filter($items, fn (array $i): bool => $i['kind'] === CompanyChanges::STOPPED), 'companyId'), $previous['from'], $previous['to']);

        foreach ($items as &$item) {
            if ($item['kind'] === CompanyChanges::NEW && isset($first[$item['companyId']])) {
                $item['firstDealOn'] = min($first[$item['companyId']]);
            }
            if ($item['kind'] === CompanyChanges::STOPPED && isset($last[$item['companyId']])) {
                $item['lastDealOn'] = max($last[$item['companyId']]);
            }
        }

        return $items;
    }

    /**
     * Days with a deal per company, from the by-company report by day.
     *
     * @param  list<int>  $companyIds
     * @return array<int, list<string>>
     */
    private function dealDays(array $companyIds, string $from, string $to): array
    {
        if ($companyIds === []) {
            return [];
        }

        $page = $this->store->run($this->catalog->get(ByCompany::NAME), new ReportRequest(
            dateFrom: $from,
            dateTo: $to,
            dimensions: ['companyId', 'date'],
            metrics: ['dspSpend', 'sspSpend'],
            filters: [new ReportFilter('companyId', 'IN', $companyIds)],
            dateGroup: 'day',
        ));

        $days = [];
        foreach ($page['data'] ?? [] as $row) {
            foreach ($row as $key => $value) {
                if (is_string($key) && preg_match('/^(\d{4}-\d{2}-\d{2})__(dspSpend|sspSpend)$/', $key, $m) === 1 && (float) $value > 0.0) {
                    $days[(int) $row['companyId']][$m[1]] = $m[1];
                }
            }
        }

        return array_map('array_values', $days);
    }
}

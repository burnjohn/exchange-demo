<?php

namespace Tests\Golden;

/**
 * Requests pinned by the golden snapshots (R0 in docs/specs/2026-12-02-migration-to-target-architecture.md).
 *
 * Payloads mirror what the UI sends today (resources/js/views/finance/financialReport/*.vue), including the
 * legacy `profit > 0` filter. Dates are relative to GoldenSnapshotTest::SEED_DATE (2026-12-01).
 * The "table" cases are not sent by the UI: they force each statistics table that
 * PlatformStatisticRepository::getQuery() can choose, so a metric refactor can prove every table still agrees.
 */
final class GoldenCases
{
    private const array METRICS = ['sspSpend', 'dspSpend', 'profit', 'netProfit'];

    private const array DSP_DIMENSIONS = [
        'dspCompanyName', 'dspCompanyStatus', 'dspCompanyCountry', 'dspIntegrationDateYMD', 'dspCompanyDateLost',
        'potentialDsp', 'dspAccountManager', 'dspSalesManager',
    ];

    private const array SSP_DIMENSIONS = [
        'sspCompanyName', 'sspCompanyStatus', 'sspCompanyCountry', 'sspIntegrationDateYMD', 'sspCompanyDateLost',
        'potentialSsp', 'sspAccountManager', 'sspSalesManager',
    ];

    /** Names that are metrics; every other column of a legacy payload is a dimension. */
    private const array METRIC_NAMES = ['sspSpend', 'dspSpend', 'profit', 'netProfit', 'requests', 'clicks', 'uniqueCompaniesCount'];

    /**
     * Every case as a request to the named report API (POST /api/v1/reports/{report}) from the exchange actor,
     * plus the buyer and seller cases that are new. The legacy payload builders below stay as they were, so the
     * old snapshots are pinned by the same parameters.
     *
     * @return array<string, array{report: string, payload: array<string, mixed>, export?: bool, actor?: array{persona: string, company: string}}>
     */
    public static function all(): array
    {
        $legacy = [
            ...self::financialReport(),
            ...self::profitBy(),
            ...self::arpc(),
            ...self::tables(),
            ...self::exports(),
        ];

        return [
            ...array_map(self::toNamedReport(...), $legacy),
            ...self::actors(),
            ...self::byCompany(),
            ...self::traffic(),
        ];
    }

    /**
     * The traffic charts (traffic-charts-v2): the exchange, one company of it (BrightBid, id 2, both sides on the
     * seed, its seller side), and a buyer and a seller cabinet. A past quarter, so nothing is partial.
     *
     * @return array<string, array{report: string, payload: array<string, mixed>, actor?: array{persona: string, company: string}}>
     */
    private static function traffic(): array
    {
        $payload = ['period' => ['from' => '2026-09-01', 'to' => '2026-11-30'], 'measure' => 'money'];

        return [
            'traffic-exchange' => ['report' => 'traffic', 'payload' => $payload],
            'traffic-exchange-company' => ['report' => 'traffic', 'payload' => [...$payload, 'companyId' => 2, 'side' => 'seller']],
            'traffic-buyer' => ['report' => 'traffic', 'actor' => ['persona' => 'buyer', 'company' => 'Falcon Programmatic'], 'payload' => [...$payload, 'side' => 'buyer']],
            'traffic-seller' => ['report' => 'traffic', 'actor' => ['persona' => 'seller', 'company' => 'BlueOrbit Media'], 'payload' => $payload],
        ];
    }

    /**
     * One row per company on the demo seed: the linked pairs are one row, a company on one side has null on the other.
     *
     * @return array<string, array{report: string, payload: array<string, mixed>, export?: bool}>
     */
    private static function byCompany(): array
    {
        $payload = [
            'dateFrom' => '2026-01-01',
            'dateTo' => '2026-11-30',
            'dimensions' => ['companyId', 'companyName', 'companySides'],
            'metrics' => ['sspSpend', 'dspSpend', 'netProfit'],
        ];

        $sep = ['dateFrom' => '2026-09-01', 'dateTo' => '2026-11-30', 'dateFromComparison' => '2026-06-01', 'dateToComparison' => '2026-08-31', 'comparison' => true];
        $year = ['dateFrom' => '2025-12-01', 'dateTo' => '2026-11-30'];

        return [
            'by-company-year' => ['report' => 'by-company', 'payload' => $payload],
            'export-by-company-csv' => ['report' => 'by-company', 'payload' => $payload, 'export' => true],
            // New with the redesign (phase B): the Total with its comparison, 12 months, weeks.
            'by-company-totals-comparison' => ['report' => 'by-company', 'payload' => [
                ...$sep, 'dimensions' => [], 'metrics' => ['dspSpend', 'sspSpend', 'profit', 'margin', 'netProfitDeduction', 'netProfit', 'netBoughtSold'],
            ]],
            'by-company-months' => ['report' => 'by-company', 'payload' => [
                ...$year, 'dimensions' => ['dateMonth'], 'dateGroup' => 'month', 'metrics' => ['dspSpend', 'sspSpend', 'profit', 'netProfitDeduction', 'netProfit'],
            ]],
            'by-company-weeks' => ['report' => 'by-company', 'payload' => [
                ...$sep, 'dimensions' => ['dateWeek'], 'dateGroup' => 'week', 'metrics' => ['netProfit'],
            ]],
            // What changed on the seed (Sep - Nov against Jun - Aug); every kind that the seed has.
            'company-changes' => ['report' => 'company-changes', 'payload' => ['period' => ['from' => '2026-09-01', 'to' => '2026-11-30'], 'compare' => 'previous']],
            // The cabinets run the report as their own company (own side only).
            'buyer-by-company-totals' => ['report' => 'by-company', 'actor' => ['persona' => 'buyer', 'company' => 'Falcon Programmatic'], 'payload' => [
                ...$sep, 'dimensions' => [], 'metrics' => ['dspSpend', 'impressions', 'ecpmDsp'],
            ]],
            'seller-by-company-months' => ['report' => 'by-company', 'actor' => ['persona' => 'seller', 'company' => 'BlueOrbit Media'], 'payload' => [
                ...$year, 'dimensions' => ['dateMonth'], 'dateGroup' => 'month', 'metrics' => ['sspSpend', 'impressions', 'ecpmSsp'],
            ]],
            // The drill-down of BrightBid (id 2, both sides on the seed).
            'by-company-endpoints' => ['report' => 'by-company', 'payload' => [
                ...$sep, 'dimensions' => ['endpointId', 'endpointSide', 'endpointRegion', 'endpointProtocol'],
                'metrics' => ['sspSpend', 'dspSpend', 'netBoughtSold', 'netProfit'],
                'filters' => [['name' => 'companyId', 'operator' => '=', 'value' => 2]], 'orderField' => 'netProfit', 'orderDirection' => 'desc',
            ]],
            'by-company-counterparts' => ['report' => 'by-company', 'payload' => [
                'dateFrom' => '2026-09-01', 'dateTo' => '2026-11-30', 'dimensions' => ['counterpartCompanyId', 'counterpartCompanyName'], 'metrics' => ['dspSpend'],
                'filters' => [['name' => 'companyId', 'operator' => '=', 'value' => 2], ['name' => 'side', 'operator' => '=', 'value' => 'buyer']],
                'orderField' => 'dspSpend', 'orderDirection' => 'desc',
            ]],
        ];
    }

    /**
     * Buyer and seller views of the same demo data: only their own company, only their side (new snapshots).
     *
     * @return array<string, array{report: string, payload: array<string, mixed>, export?: bool, actor: array{persona: string, company: string}}>
     */
    private static function actors(): array
    {
        $buyer = ['persona' => 'buyer', 'company' => 'Falcon Programmatic'];
        $seller = ['persona' => 'seller', 'company' => 'BlueOrbit Media'];
        $period = ['2026-09-01', '2026-11-30'];

        $case = fn (string $report, array $dimensions, array $metrics, array $actor, ?string $dateGroup = null, array $filters = []): array => [
            'report' => $report,
            'actor' => $actor,
            'payload' => self::v1($period, $dimensions, $metrics, $filters, $dateGroup, $dimensions[0]),
        ];

        return [
            'buyer-fr-month' => $case('financial-overview', ['dateMonth', 'dspCompanyName'], ['dspSpend'], $buyer),
            'seller-fr-month' => $case('financial-overview', ['dateMonth', 'sspCompanyName'], ['sspSpend'], $seller),
            'buyer-statistics-month' => $case('platform-statistics', ['dateMonth', 'dspCompanyName'], ['dspSpend', 'impressions'], $buyer, 'month'),
            'seller-statistics-month' => $case('platform-statistics', ['dateMonth', 'sspCompanyName'], ['sspSpend', 'impressions'], $seller, 'month'),
            'buyer-fr-other-company-filter' => $case('financial-overview', ['dateMonth', 'dspCompanyName'], ['dspSpend'], $buyer, null, [
                ['name' => 'dspCompanyName', 'operator' => 'IN', 'value' => ['Apex Demand']],
            ]),
            'export-buyer-fr-month-csv' => [...$case('financial-overview', ['dateMonth', 'dspCompanyName'], ['dspSpend'], $buyer), 'export' => true],
        ];
    }

    /**
     * @param  array{route: string, payload: array<string, mixed>, export?: bool}  $case
     * @return array{report: string, payload: array<string, mixed>, export?: bool}
     */
    private static function toNamedReport(array $case): array
    {
        $payload = $case['payload'];
        $report = match ($case['route']) {
            'finance.financial-report', 'finance.financial-report.download' => 'financial-overview',
            'finance.financial-report-by-profit', 'finance.financial-report-by-profit.download' => 'profit-by',
            default => in_array('uniqueCompaniesCount', $payload['columns'], true) ? 'arpc' : 'platform-statistics',
        };
        $columns = $payload['columns'];
        $v1 = [
            'dateFrom' => $payload['dateFrom'],
            'dateTo' => $payload['dateTo'],
            'dateFromComparison' => null,
            'dateToComparison' => null,
            'comparison' => false,
            'dimensions' => array_values(array_diff($columns, self::METRIC_NAMES)),
            'metrics' => array_values(array_intersect($columns, self::METRIC_NAMES)),
            'filters' => array_map(
                fn (array $f): array => ['name' => $f['field'], 'operator' => $f['operator'], 'value' => $f['value']],
                $payload['filters'],
            ),
            'dateGroup' => $payload['dateGroup'],
            'orderField' => $payload['orderField'],
            'orderDirection' => $payload['orderDirection'],
            'page' => $payload['page'],
            'perPage' => $payload['perPage'],
            'cacheMinutes' => $payload['cacheMinutes'],
        ];
        if (! empty($case['export'])) {
            $v1['format'] = 'csv';
        }

        return ['report' => $report, 'payload' => $v1, ...(isset($case['export']) ? ['export' => $case['export']] : [])];
    }

    /**
     * @param  array{0: string, 1: string}  $period
     * @param  array<int, string>  $dimensions
     * @param  array<int, string>  $metrics
     * @param  array<int, array<string, mixed>>  $filters
     * @return array<string, mixed>
     */
    private static function v1(array $period, array $dimensions, array $metrics, array $filters, ?string $dateGroup, ?string $orderField): array
    {
        return [
            'dateFrom' => $period[0],
            'dateTo' => $period[1],
            'dimensions' => $dimensions,
            'metrics' => $metrics,
            'filters' => $filters,
            'dateGroup' => $dateGroup,
            'orderField' => $orderField,
            'orderDirection' => 'asc',
        ];
    }

    /**
     * Tab 1, FinancialReportAll.vue getParams().
     *
     * @return array<string, array{route: string, payload: array<string, mixed>}>
     */
    private static function financialReport(): array
    {
        $year = ['2025-10-01', '2026-11-30'];
        $quarter = ['2026-09-01', '2026-11-30'];
        $month = ['2026-11-01', '2026-11-30'];

        return [
            'fr-dsp-month-all-dimensions' => self::fr($year, ['dateMonth', ...self::DSP_DIMENSIONS]),
            'fr-ssp-month-all-dimensions' => self::fr($year, ['dateMonth', ...self::SSP_DIMENSIONS]),
            'fr-region-month' => self::fr($year, ['dateMonth', 'region']),
            'fr-dsp-week' => self::fr($quarter, ['dateWeek', 'dspCompanyName']),
            'fr-ssp-week' => self::fr($quarter, ['dateWeek', 'sspCompanyName']),
            'fr-dsp-day' => self::fr($month, ['date', 'dspCompanyName']),
            'fr-region-day' => self::fr($month, ['date', 'region']),
            'fr-dsp-filters-priority-status-country' => self::fr($year, ['dateMonth', 'dspCompanyName'], [
                ['field' => 'potentialDsp', 'operator' => 'IN', 'value' => ['high', 'medium']],
                ['field' => 'dspCompanyStatus', 'operator' => 'IN', 'value' => ['active', 'lost']],
                ['field' => 'dspCompanyCountry', 'operator' => 'IN', 'value' => ['USA', 'GBR', 'NLD']],
            ]),
            'fr-dsp-filters-managers' => self::fr($year, ['dateMonth', 'dspCompanyName'], [
                ['field' => 'dspAccountManagerId', 'operator' => '=', 'value' => 4],
                ['field' => 'dspSalesManagerId', 'operator' => '=', 'value' => 5],
            ]),
            'fr-ssp-filters-dates' => self::fr($year, ['dateMonth', 'sspCompanyName'], [
                ['field' => 'sspIntegrationDateYMD', 'operator' => '>=', 'value' => '2025-01-01'],
                ['field' => 'sspIntegrationDateYMD', 'operator' => '<=', 'value' => '2026-03-31'],
            ]),
            'fr-ssp-filters-date-lost' => self::fr($year, ['dateMonth', 'sspCompanyName'], [
                ['field' => 'sspCompanyDateLost', 'operator' => '>=', 'value' => '2026-01-01'],
                ['field' => 'sspCompanyDateLost', 'operator' => '<=', 'value' => '2026-12-31'],
            ]),
            'fr-ssp-filters-company-names' => self::fr($year, ['dateMonth', 'sspCompanyName'], [
                ['field' => 'sspCompanyName', 'operator' => 'IN', 'value' => ['BlueOrbit Media', 'Harbor Mobile']],
            ]),
        ];
    }

    /**
     * Tab 2, FinancialReportAllProfitBy.vue getParams(). The server forces dateGroup "history".
     *
     * @return array<string, array{route: string, payload: array<string, mixed>}>
     */
    private static function profitBy(): array
    {
        $month = ['2026-11-01', '2026-11-30'];
        $year = ['2025-12-01', '2026-11-30'];
        $cases = [];

        foreach ([
            'sspWorkingAccountManager', 'sspWorkingSalesManager', 'sspIntegration',
            'dspWorkingAccountManager', 'dspWorkingSalesManager', 'dspIntegration',
        ] as $column) {
            $cases['pb-'.$column.'-week'] = self::pb($month, ['dateWeek', $column]);
        }

        $cases['pb-dspWorkingAccountManager-month-with-companies'] = self::pb(
            $year,
            ['dateMonth', 'dspWorkingAccountManager', 'dspCompanyName', 'sspCompanyName'],
        );
        $cases['pb-sspWorkingSalesManager-quarter'] = self::pb($year, ['dateQuarter', 'sspWorkingSalesManager']);
        $cases['pb-sspWorkingAccountManager-day-filtered'] = self::pb($month, ['date', 'sspWorkingAccountManager'], [
            ['field' => 'sspAccountManagerId', 'operator' => '=', 'value' => 2],
        ]);

        return $cases;
    }

    /**
     * Tab 3, FinancialReportAllArpc.vue handleFilteredArpc() and TableGeneralArpc.vue fetchData().
     *
     * @return array<string, array{route: string, payload: array<string, mixed>}>
     */
    private static function arpc(): array
    {
        $cases = [];

        foreach (['dspAccountManager' => 1, 'dspSalesManager' => 6] as $managerColumn => $managerId) {
            $cases['arpc-'.$managerColumn] = self::arpcCase($managerColumn);
            $cases['arpc-'.$managerColumn.'-one-manager'] = self::arpcCase($managerColumn, [
                ['field' => $managerColumn.'Id', 'operator' => '=', 'value' => $managerId],
            ]);
            $cases['arpc-'.$managerColumn.'-any-manager'] = self::arpcCase($managerColumn, [
                ['field' => $managerColumn.'Id', 'operator' => '!=', 'value' => 0],
            ]);
        }

        return $cases;
    }

    /**
     * Not sent by the UI: one request per statistics table chosen by PlatformStatisticRepository::getQuery().
     *
     * @return array<string, array{route: string, payload: array<string, mixed>}>
     */
    private static function tables(): array
    {
        // `requests` and `clicks` are missing from the endpoint hourly table. Without them getQuery() picks that
        // table for almost any request, and the monthly, yearly and raw tables would stay unpinned.
        $base = ['dspCompanyName', 'sspSpend', 'dspSpend', 'profit', 'requests', 'clicks'];

        return [
            // A whole calendar year without a date column → yearly table.
            'table-yearly-range' => self::statistics(['2025-01-01', '2025-12-31'], $base),
            // A range of whole months without a date column → monthly table.
            'table-monthly-range' => self::statistics(['2026-06-01', '2026-11-30'], $base),
            // dateGroup "month" with a date column → monthly table, including netProfit.
            'table-monthly-group' => self::statistics(['2026-06-01', '2026-11-30'], ['dateMonth', ...$base, 'netProfit'], 'month'),
            // dateGroup "year" → yearly table.
            'table-yearly-group' => self::statistics(['2025-01-01', '2026-11-30'], ['dateYear', ...$base, 'netProfit'], 'year'),
            // The same metrics as table-monthly-group without requests/clicks → endpoint hourly table.
            'table-hourly-month-group' => self::statistics(['2026-06-01', '2026-11-30'], ['dateMonth', 'dspCompanyName', 'sspSpend', 'dspSpend', 'profit', 'netProfit'], 'month'),
            // Only endpoint-level columns → endpoint hourly table.
            'table-endpoint-hourly' => self::statistics(['2026-11-01', '2026-11-30'], ['date', 'dspId', 'sspId', 'dspSpend', 'sspSpend'], 'day'),
            // A partial month with a dimension the hourly table lacks → raw table.
            'table-raw' => self::statistics(['2026-11-10', '2026-11-20'], ['date', ...$base, 'netProfit'], 'day'),
            // Profit history with the same metrics, to pin today's netProfit drift between tables.
            // Profit history has empty expressions for requests and clicks, so they are left out here.
            'table-profit-history' => self::statistics(['2026-06-01', '2026-11-30'], ['dateMonth', 'dspCompanyName', 'sspSpend', 'dspSpend', 'profit', 'netProfit'], 'history'),
        ];
    }

    /**
     * The download buttons post the same payload as the table plus a file format.
     *
     * @return array<string, array{route: string, payload: array<string, mixed>, export: bool}>
     */
    private static function exports(): array
    {
        $fr = self::fr(['2025-10-01', '2026-11-30'], ['dateMonth', ...self::DSP_DIMENSIONS]);
        $frWeek = self::fr(['2026-09-01', '2026-11-30'], ['dateWeek', 'sspCompanyName']);
        $pb = self::pb(['2026-11-01', '2026-11-30'], ['dateWeek', 'dspWorkingAccountManager']);

        return [
            'export-fr-dsp-month-csv' => self::export('finance.financial-report.download', $fr['payload']),
            'export-fr-ssp-week-csv' => self::export('finance.financial-report.download', $frWeek['payload']),
            'export-pb-dsp-account-manager-csv' => self::export('finance.financial-report-by-profit.download', $pb['payload']),
        ];
    }

    /**
     * @param  array{0: string, 1: string}  $period
     * @param  array<int, string>  $dimensions
     * @param  array<int, array<string, mixed>>  $filters
     * @return array{route: string, payload: array<string, mixed>}
     */
    private static function fr(array $period, array $dimensions, array $filters = []): array
    {
        return [
            'route' => 'finance.financial-report',
            'payload' => self::payload($period, [...$dimensions, ...self::METRICS], [
                ['field' => 'profit', 'operator' => '>', 'value' => 0],
                ...$filters,
            ], 'day', 'profitTotal'),
        ];
    }

    /**
     * @param  array{0: string, 1: string}  $period
     * @param  array<int, string>  $dimensions
     * @param  array<int, array<string, mixed>>  $filters
     * @return array{route: string, payload: array<string, mixed>}
     */
    private static function pb(array $period, array $dimensions, array $filters = []): array
    {
        return [
            'route' => 'finance.financial-report-by-profit',
            'payload' => self::payload($period, [...$dimensions, ...self::METRICS], [
                ['field' => 'profit', 'operator' => '>', 'value' => 0],
                ...$filters,
            ], null, 'date'),
        ];
    }

    /**
     * @param  array<int, array<string, mixed>>  $filters
     * @return array{route: string, payload: array<string, mixed>}
     */
    private static function arpcCase(string $managerColumn, array $filters = []): array
    {
        $payload = self::payload(
            ['2025-12-01', '2026-11-30'],
            ['dateMonth', 'potential', 'dspSpend', 'uniqueCompaniesCount', $managerColumn, $managerColumn.'Id'],
            [
                ['field' => 'potential', 'operator' => '!=', 'value' => 'null'],
                ['field' => 'dspSpend', 'operator' => '>', 'value' => 0],
                ...$filters,
            ],
            null,
            'dateMonth',
        );
        $payload['perPage'] = 100000;
        $payload['orderDirection'] = 'desc';

        return ['route' => 'statistics.platform-statistic', 'payload' => $payload];
    }

    /**
     * @param  array{0: string, 1: string}  $period
     * @param  array<int, string>  $columns
     * @return array{route: string, payload: array<string, mixed>}
     */
    private static function statistics(array $period, array $columns, ?string $dateGroup = null): array
    {
        return [
            'route' => 'statistics.platform-statistic',
            'payload' => self::payload($period, $columns, [], $dateGroup, $columns[0]),
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array{route: string, payload: array<string, mixed>, export: bool}
     */
    private static function export(string $route, array $payload): array
    {
        return ['route' => $route, 'payload' => [...$payload, 'downloadFileFormat' => 'Csv'], 'export' => true];
    }

    /**
     * Same keys and defaults as resources/js/lib/dto/StatisticFiltersDTO.js toArray().
     *
     * @param  array{0: string, 1: string}  $period
     * @param  array<int, string>  $columns
     * @param  array<int, array<string, mixed>>  $filters
     * @return array<string, mixed>
     */
    private static function payload(array $period, array $columns, array $filters, ?string $dateGroup, ?string $orderField): array
    {
        return [
            'columns' => $columns,
            'dateFrom' => $period[0],
            'dateTo' => $period[1],
            'dateFromComparison' => null,
            'dateToComparison' => null,
            'timezone' => null,
            'addHour' => null,
            'dateGroup' => $dateGroup,
            'comparison' => false,
            'orderField' => $orderField,
            'orderDirection' => 'asc',
            'page' => 1,
            'perPage' => 300000,
            'maxMinutesToWait' => 2,
            'downloadFileFormat' => 'Csv',
            'cacheMinutes' => 0,
            'withoutGlobalFilters' => false,
            'filters' => $filters,
        ];
    }
}

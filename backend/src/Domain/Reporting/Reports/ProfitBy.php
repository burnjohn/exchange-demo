<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting\Reports;

use Exchange\Domain\Access\Persona;
use Exchange\Domain\Reporting\MetricVisibility as V;
use Exchange\Domain\Reporting\ReportDefinition;

/** Financial Report, tab 2: profit by working manager and integration type. Always read from profit history. */
final class ProfitBy
{
    public const string NAME = 'profit-by';

    public static function definition(): ReportDefinition
    {
        return new ReportDefinition(
            name: self::NAME,
            dimensions: array_fill_keys([
                'date', 'dateMonth', 'dateWeek', 'dateYear', 'dateQuarter',
                'sspWorkingAccountManager', 'sspWorkingSalesManager', 'sspIntegration',
                'dspWorkingAccountManager', 'dspWorkingSalesManager', 'dspIntegration',
                'dspCompanyName', 'sspCompanyName',
            ], V::ExchangeOnly),
            metrics: ['sspSpend', 'dspSpend', 'profit', 'netProfit'],
            filters: array_fill_keys(['profit', 'sspAccountManagerId', 'dspAccountManagerId', 'sspSalesManagerId', 'dspSalesManagerId'], V::ExchangeOnly),
            dateGroups: [null, 'history'],
            personas: [Persona::Exchange],
            forcedDateGroup: 'history',
            pivoted: true,
            showTotals: false,
        );
    }
}

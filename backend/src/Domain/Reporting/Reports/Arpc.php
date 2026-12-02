<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting\Reports;

use Exchange\Domain\Access\Persona;
use Exchange\Domain\Reporting\MetricVisibility as V;
use Exchange\Domain\Reporting\ReportDefinition;

/** Financial Report, tab 3: average revenue per company by priority and manager. */
final class Arpc
{
    public const string NAME = 'arpc';

    public static function definition(): ReportDefinition
    {
        return new ReportDefinition(
            name: self::NAME,
            dimensions: array_fill_keys([
                'dateMonth', 'potential', 'dspAccountManager', 'dspAccountManagerId', 'dspSalesManager', 'dspSalesManagerId',
            ], V::ExchangeOnly),
            metrics: ['dspSpend', 'uniqueCompaniesCount', 'arpc'],
            filters: array_fill_keys(['potential', 'dspSpend', 'dspAccountManagerId', 'dspSalesManagerId'], V::ExchangeOnly),
            dateGroups: [null],
            personas: [Persona::Exchange],
            columnOrder: ['dateMonth', 'potential', 'dspSpend', 'uniqueCompaniesCount', 'arpc', 'dspAccountManager', 'dspAccountManagerId', 'dspSalesManager', 'dspSalesManagerId'],
        );
    }
}

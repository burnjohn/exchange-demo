<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting\Reports;

use Exchange\Domain\Access\Persona;
use Exchange\Domain\Reporting\MetricVisibility as V;
use Exchange\Domain\Reporting\ReportDefinition;

/**
 * One row per company: id, label, sides, sold (Σ sspSpend of its supply account), bought (Σ dspSpend of its
 * demand account) and net profit. Exchange only: it shows both sides of a company next to each other.
 *
 * The row always carries `companyId`, `companyName` and `sides`; the requested metrics decide which of
 * `sold`, `bought` and `netProfit` follow. A side the company does not have is null, never 0.
 */
final class ByCompany
{
    public const string NAME = 'by-company';

    public static function definition(): ReportDefinition
    {
        return new ReportDefinition(
            name: self::NAME,
            dimensions: array_fill_keys(['companyId', 'companyName', 'sides'], V::ExchangeOnly),
            metrics: ['sold', 'bought', 'netProfit'],
            filters: [],
            dateGroups: [null],
            personas: [Persona::Exchange],
            showTotals: false,
        );
    }
}

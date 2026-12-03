<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting\Reports;

use Exchange\Domain\Access\Persona;
use Exchange\Domain\Reporting\MetricVisibility as V;
use Exchange\Domain\Reporting\ReportDefinition;

/**
 * The by-company report: one row per company (or per side, endpoint or counterpart of a company), built from
 * per-account sums. A company is its accounts linked by id; names are labels.
 *
 * The exchange may ask for the whole allow-list. A buyer or seller runs it as the actor's own company: no
 * dimension or `dateMonth`, no filters, and only the metrics the registry shows that side (`dspSpend`,
 * `impressions`, `ecpmDsp` / `sspSpend`, `impressions`, `ecpmSsp`; `netBoughtSold` for a company on both sides).
 * Anything outside is 422, never stripped (the policy checks the visibility of each name).
 */
final class ByCompany
{
    public const string NAME = 'by-company';

    /** Date dimensions and the date group each one implies. */
    public const array PERIOD_DIMENSIONS = ['dateMonth' => 'month', 'dateWeek' => 'week', 'date' => 'day'];

    /** Dimensions that put one row per company. */
    public const array COMPANY_DIMENSIONS = ['companyId', 'companyName', 'companySides'];

    public const array ENDPOINT_DIMENSIONS = ['endpointId', 'endpointSide', 'endpointRegion', 'endpointProtocol'];

    public const array COUNTERPART_DIMENSIONS = ['counterpartCompanyId', 'counterpartCompanyName'];

    public static function definition(): ReportDefinition
    {
        return new ReportDefinition(
            name: self::NAME,
            dimensions: [
                'dateMonth' => V::Everyone,
                ...array_fill_keys([
                    'dateWeek', 'date', ...self::COMPANY_DIMENSIONS, 'side', ...self::ENDPOINT_DIMENSIONS, ...self::COUNTERPART_DIMENSIONS,
                ], V::ExchangeOnly),
            ],
            metrics: ['sspSpend', 'dspSpend', 'profit', 'netProfit', 'netProfitDeduction', 'margin', 'netBoughtSold', 'impressions', 'ecpmDsp', 'ecpmSsp'],
            filters: array_fill_keys(['netProfit', 'accountManagerId', 'companyId', 'side'], V::ExchangeOnly),
            dateGroups: [null, 'day', 'week', 'month'],
            personas: [Persona::Exchange, Persona::Buyer, Persona::Seller],
            showTotals: false,
        );
    }
}

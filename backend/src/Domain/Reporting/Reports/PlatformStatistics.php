<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting\Reports;

use Exchange\Domain\Access\Persona;
use Exchange\Domain\Reporting\MetricVisibility as V;
use Exchange\Domain\Reporting\ReportDefinition;

/** Plain statistics rows (no pivot): one row per combination of dimensions. */
final class PlatformStatistics
{
    public const string NAME = 'platform-statistics';

    public static function definition(): ReportDefinition
    {
        return new ReportDefinition(
            name: self::NAME,
            dimensions: [
                ...array_fill_keys(['date', 'dateMonth', 'dateWeek', 'dateYear', 'dateQuarter'], V::Everyone),
                'dspCompanyName' => V::BuyerSide,
                'sspCompanyName' => V::SellerSide,
                'dspId' => V::ExchangeOnly,
                'sspId' => V::ExchangeOnly,
            ],
            metrics: ['sspSpend', 'dspSpend', 'profit', 'netProfit', 'requests', 'clicks', 'impressions', 'bids', 'conversions', 'backfills', 'ctr', 'ecpm', 'ecpmSsp', 'margin'],
            filters: [
                'dspCompanyId' => V::BuyerSide,
                'sspCompanyId' => V::SellerSide,
                'dspCompanyName' => V::BuyerSide,
                'sspCompanyName' => V::SellerSide,
                'profit' => V::ExchangeOnly,
            ],
            dateGroups: [null, 'day', 'month', 'year', 'history'],
            personas: [Persona::Exchange, Persona::Buyer, Persona::Seller],
        );
    }
}

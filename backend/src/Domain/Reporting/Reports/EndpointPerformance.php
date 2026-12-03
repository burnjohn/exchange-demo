<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting\Reports;

use Exchange\Domain\Access\Persona;
use Exchange\Domain\Reporting\MetricVisibility as V;
use Exchange\Domain\Reporting\ReportDefinition;

/**
 * One row per endpoint over the period: volume, spend and price, with a Total row.
 *
 * The rows are the endpoints of one side: supply endpoints (`sspId`, `sspName`) or demand endpoints (`dspId`,
 * `dspName`). A seller sees its own supply endpoints, a buyer its own demand endpoints, the exchange either side
 * of every company, optionally narrowed to one company (`companyId`, the id of the company, not of an account).
 */
final class EndpointPerformance
{
    public const string NAME = 'endpoint-performance';

    public const array SUPPLY_DIMENSIONS = ['sspId', 'sspName'];

    public const array DEMAND_DIMENSIONS = ['dspId', 'dspName'];

    /** Metrics that are a ratio of two sums; everything else adds up across endpoints. */
    public const array RATIO_METRICS = ['ctr', 'ecpm', 'ecpmSsp', 'margin', 'marginEcpm'];

    public static function definition(): ReportDefinition
    {
        return new ReportDefinition(
            name: self::NAME,
            dimensions: [
                ...array_fill_keys(self::SUPPLY_DIMENSIONS, V::SellerSide),
                ...array_fill_keys(self::DEMAND_DIMENSIONS, V::BuyerSide),
            ],
            metrics: ['impressions', 'clicks', 'ctr', 'sspSpend', 'ecpmSsp', 'dspSpend', 'ecpm', 'profit', 'margin', 'marginEcpm'],
            filters: [
                'companyId' => V::ExchangeOnly,
                // a part of the endpoint name, operator LIKE
                'sspName' => V::SellerSide,
                'dspName' => V::BuyerSide,
            ],
            dateGroups: [null],
            personas: [Persona::Exchange, Persona::Buyer, Persona::Seller],
        );
    }
}

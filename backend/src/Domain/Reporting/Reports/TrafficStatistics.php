<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting\Reports;

use Exchange\Domain\Access\Persona;
use Exchange\Domain\Reporting\MetricVisibility as V;
use Exchange\Domain\Reporting\ReportDefinition;
use Exchange\Domain\Reporting\StatisticsTable;

/**
 * The statistics behind the traffic charts: sums of the funnel counts and of the money of a persona by weekday,
 * hour, country and device type. It is internal (not in the report catalog, no route of its own): `RunTraffic`
 * asks the statistics store for it, so the formulas stay in the registry and the access policy checks every name.
 *
 * Every query reads the raw `platform_statistics` table. Only that table has the hour together with wins, requests,
 * bids, country and device type, and the monthly table would add the impressions of unpaid inventory, so the
 * table is pinned: the selector gives a metric it cannot serve a 422, never another table.
 */
final class TrafficStatistics
{
    public const string NAME = 'traffic-statistics';

    /** @var list<string> grouping, each a fixed expression of the engine (never request input) */
    public const array DIMENSIONS = ['weekday', 'hour', 'country', 'deviceType'];

    public static function definition(): ReportDefinition
    {
        return new ReportDefinition(
            name: self::NAME,
            dimensions: array_fill_keys(self::DIMENSIONS, V::Everyone),
            metrics: ['requests', 'bids', 'wins', 'impressions', 'clicks', 'netProfit', 'dspSpend', 'sspSpend'],
            filters: array_fill_keys(['dspCompanyId', 'sspCompanyId', 'accountManagerId'], V::ExchangeOnly),
            dateGroups: [null],
            personas: [Persona::Exchange, Persona::Buyer, Persona::Seller],
            showTotals: false,
            table: StatisticsTable::Platform,
        );
    }
}

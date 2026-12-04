<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

/**
 * The five statistics tables a report can be read from, and the measures each of them holds.
 */
enum StatisticsTable: string
{
    /** The raw per-hour table: every measure. */
    case Platform = 'platform';
    case Monthly = 'monthly';
    case Yearly = 'yearly';
    /** Per-hour endpoint rollup: spend and impressions only (no requests, clicks, bids). */
    case EndpointHourly = 'endpoint-hourly';
    /** Profit history: spend and impressions only, keeps the account managers of the day. */
    case ProfitHistory = 'profit-history';

    /**
     * @return list<Measure>
     */
    public function measures(): array
    {
        $core = [Measure::dspSpend, Measure::sspSpend, Measure::impressions, Measure::netRevenue, Measure::uniqueCompanies];
        $aggregated = [
            ...$core,
            Measure::grossProfit, Measure::clicks, Measure::bids, Measure::wins, Measure::conversions, Measure::backfills, Measure::requests,
            Measure::swymDeduction,
        ];

        return match ($this) {
            // The weighted SWYM measures sum raw columns; on the monthly and yearly tables those columns are aggregate
            // states and ClickHouse rejects the query, so only the raw table can give them.
            self::Platform => [
                ...$aggregated,
                Measure::impressionsGross, Measure::views, Measure::viewsMeasurable,
                Measure::swymSpend, Measure::swymWeightedMargin, Measure::swymMediaCost,
            ],
            self::Monthly, self::Yearly => $aggregated,
            self::EndpointHourly, self::ProfitHistory => $core,
        };
    }

    public function has(Measure $measure): bool
    {
        return in_array($measure, $this->measures(), true);
    }
}

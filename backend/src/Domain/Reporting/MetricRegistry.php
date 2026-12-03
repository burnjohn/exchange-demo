<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

/**
 * The single place where metric formulas live ("One formula per metric").
 * Nothing else in the code base may spell a metric expression.
 */
final class MetricRegistry
{
    /** Name of the Profit History variant of netProfit (decision D3): it never deducted SWYM margin. */
    public const string NET_PROFIT_PROFIT_HISTORY = 'profit-history';

    /** Name of the matching margin variant: without SWYM, margin = 100 − seller side / buyer side. */
    public const string MARGIN_PROFIT_HISTORY = 'profit-history';

    /** @var list<Metric> */
    private array $metrics;

    /** @var array<string, Metric> */
    private array $byName = [];

    public function __construct()
    {
        $historyTables = [StatisticsTable::EndpointHourly, StatisticsTable::ProfitHistory];

        $this->metrics = [
            new Metric('dspSpend', 'round(dspSpend, 4)', MetricUnit::Money, MetricAggregation::Sum, MetricTotal::SumOfRows, MetricVisibility::BuyerSide, aliases: ['dspspend']),
            new Metric('sspSpend', 'round(sspSpend, 4)', MetricUnit::Money, MetricAggregation::Sum, MetricTotal::SumOfRows, MetricVisibility::SellerSide, aliases: ['impspend']),
            new Metric('profit', 'round(dspSpend - sspSpend, 2)', MetricUnit::Money, MetricAggregation::Sum, MetricTotal::SumOfRows, MetricVisibility::ExchangeOnly),
            new Metric(
                'netProfit',
                'round(netRevenue - swymDeduction, 2)',
                MetricUnit::Money, MetricAggregation::Sum, MetricTotal::SumOfRows, MetricVisibility::ExchangeOnly,
                variants: [new MetricVariant(self::NET_PROFIT_PROFIT_HISTORY, 'round(netRevenue, 2)', $historyTables)],
            ),
            new Metric(
                'margin',
                'round((grossProfit + swymDeduction) / nullIf(dspSpend, 0) * 100, 2)',
                MetricUnit::Percent, MetricAggregation::Ratio, MetricTotal::FromSums, MetricVisibility::ExchangeOnly,
                variants: [new MetricVariant(self::MARGIN_PROFIT_HISTORY, 'round(100 - (sspSpend / dspSpend * 100), 2)', $historyTables)],
            ),
            new Metric('impressions', 'toUInt64(impressions)', MetricUnit::Count, MetricAggregation::Sum, MetricTotal::SumOfRows, MetricVisibility::Everyone),
            new Metric('clicks', 'clicks', MetricUnit::Count, MetricAggregation::Sum, MetricTotal::SumOfRows, MetricVisibility::Everyone),
            new Metric('bids', 'bids', MetricUnit::Count, MetricAggregation::Sum, MetricTotal::SumOfRows, MetricVisibility::Everyone),
            new Metric('wins', 'wins', MetricUnit::Count, MetricAggregation::Sum, MetricTotal::SumOfRows, MetricVisibility::Everyone),
            new Metric('conversions', 'conversions', MetricUnit::Count, MetricAggregation::Sum, MetricTotal::SumOfRows, MetricVisibility::Everyone),
            new Metric('backfills', 'backfills', MetricUnit::Count, MetricAggregation::Sum, MetricTotal::SumOfRows, MetricVisibility::Everyone),
            new Metric('requests', 'requests', MetricUnit::Count, MetricAggregation::Sum, MetricTotal::SumOfRows, MetricVisibility::Everyone),
            new Metric('ctr', 'round(clicks / impressions * 100, 2)', MetricUnit::Percent, MetricAggregation::Ratio, MetricTotal::FromSums, MetricVisibility::Everyone),
            new Metric('ecpmSsp', 'floor(sspSpend / impressions * 1000, 2)', MetricUnit::Cpm, MetricAggregation::Ratio, MetricTotal::FromSums, MetricVisibility::SellerSide),
            new Metric('ecpm', 'floor(dspSpend / impressions * 1000, 2)', MetricUnit::Cpm, MetricAggregation::Ratio, MetricTotal::FromSums, MetricVisibility::BuyerSide, aliases: ['ecpmDsp']),
            new Metric('uniqueCompaniesCount', 'uniqueCompanies', MetricUnit::Count, MetricAggregation::DistinctCount, MetricTotal::Distinct, MetricVisibility::ExchangeOnly),
            new Metric('swymRevshare', 'swymWeightedMargin / nullIf(swymSpend, 0)', MetricUnit::Percent, MetricAggregation::Ratio, MetricTotal::FromSums, MetricVisibility::ExchangeOnly),
            new Metric('swymMediaCost', 'round(swymMediaCost, 4)', MetricUnit::Money, MetricAggregation::Sum, MetricTotal::SumOfRows, MetricVisibility::ExchangeOnly),
            new Metric(
                'viewability',
                'round(if(views > impressionsGross, impressionsGross, views) / if(viewsMeasurable > impressionsGross, impressionsGross, viewsMeasurable) * 100, 2)',
                MetricUnit::Percent, MetricAggregation::Ratio, MetricTotal::FromSums, MetricVisibility::Everyone,
            ),
            new Metric(
                'nmRate',
                'round((impressionsGross - if(viewsMeasurable > impressionsGross, impressionsGross, viewsMeasurable)) / impressionsGross * 100, 2)',
                MetricUnit::Percent, MetricAggregation::Ratio, MetricTotal::FromSums, MetricVisibility::Everyone,
            ),
            new Metric(
                'viewabilityTotal',
                'round(if(views > impressionsGross, impressionsGross, views) / impressionsGross * 100, 2)',
                MetricUnit::Percent, MetricAggregation::Ratio, MetricTotal::FromSums, MetricVisibility::Everyone,
            ),
        ];

        // Compositions: defined once, over metrics that already exist. Their formula is built from the formulas of
        // those metrics, so a change of `profit` or `netProfit` changes them too.
        $this->metrics[] = $this->difference('netProfitDeduction', 'profit', 'netProfit', MetricVisibility::ExchangeOnly);
        $this->metrics[] = $this->difference('netBoughtSold', 'dspSpend', 'sspSpend', MetricVisibility::ExchangeOrBothSides);

        foreach ($this->metrics as $metric) {
            foreach ($metric->names() as $name) {
                $this->byName[$name] = $metric;
            }
        }
    }

    /**
     * `$minuend − $subtrahend` over two metrics of the registry (money, summed in a Total).
     */
    private function difference(string $id, string $minuend, string $subtrahend, MetricVisibility $visibility): Metric
    {
        $byId = [];
        foreach ($this->metrics as $metric) {
            $byId[$metric->id] = $metric;
        }

        return new Metric(
            $id,
            "round(({$byId[$minuend]->formula}) - ({$byId[$subtrahend]->formula}), 2)",
            MetricUnit::Money, MetricAggregation::Sum, MetricTotal::SumOfRows, $visibility,
            differenceOf: [$minuend, $subtrahend],
        );
    }

    /**
     * @return list<Metric>
     */
    public function all(): array
    {
        return $this->metrics;
    }

    public function has(string $name): bool
    {
        return isset($this->byName[$name]);
    }

    public function find(string $name): ?Metric
    {
        return $this->byName[$name] ?? null;
    }

    public function get(string $name): Metric
    {
        return $this->byName[$name] ?? throw MetricNotAvailable::forMetric($name);
    }

    /**
     * Request names (ids and aliases) of every metric the table can produce.
     *
     * @return list<string>
     */
    public function namesFor(StatisticsTable $table): array
    {
        $names = [];
        foreach ($this->metrics as $metric) {
            if ($metric->isAvailableOn($table)) {
                array_push($names, ...$metric->names());
            }
        }

        return $names;
    }
}

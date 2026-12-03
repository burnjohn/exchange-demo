<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\ClickHouse;

use Exchange\Domain\Reporting\Measure;
use Exchange\Domain\Reporting\MetricRegistry;
use Exchange\Domain\Reporting\StatisticsTable;
use Exchange\Domain\Shared\PassThroughIds;

/**
 * Compiles the metric registry into ClickHouse expressions for one statistics table.
 *
 * The formulas come from the registry only. This class knows how a base measure is spelled on a table:
 * a plain SUM on the raw rows, sumMerge on the aggregate states of the monthly and yearly tables, and the
 * `nopay` column instead of `inventoryId` on the hourly and history rollups.
 */
final class MetricCompiler
{
    private const string REVENUE_SHARE = "dictGetInt8('sa_dsp', 'revenue_share', toUInt64(dspId))";

    private const string SWYM_HAS = "dictHas('sa_swym_deals', toUInt64OrZero(dspDealId))";

    private const string SWYM_MARGIN = "dictGetUInt32('sa_swym_deals', 'margin', toUInt64OrZero(dspDealId))";

    public function __construct(private readonly MetricRegistry $registry = new MetricRegistry) {}

    /**
     * Request name (metric id or alias) => SQL expression, for every metric the table can produce.
     *
     * @return array<string, string>
     */
    public function compile(StatisticsTable $table): array
    {
        $expressions = [];
        foreach ($this->registry->all() as $metric) {
            $formula = $metric->formulaFor($table);
            if ($formula === null) {
                continue;
            }
            $sql = $this->substitute($formula, $table);
            foreach ($metric->names() as $name) {
                $expressions[$name] = $sql;
            }
        }

        return $expressions;
    }

    /**
     * The expression of one metric (id or alias) on the table, or null when the table cannot give it.
     */
    public function expression(string $name, StatisticsTable $table): ?string
    {
        $metric = $this->registry->find($name);
        $formula = $metric?->formulaFor($table);

        return $formula === null ? null : $this->substitute($formula, $table);
    }

    private function substitute(string $formula, StatisticsTable $table): string
    {
        return (string) preg_replace_callback(
            '/[A-Za-z_][A-Za-z0-9_]*/',
            function (array $m) use ($table): string {
                $measure = Measure::tryFrom($m[0]);

                return $measure === null ? $m[0] : $this->measure($measure, $table);
            },
            $formula,
        );
    }

    private function measure(Measure $measure, StatisticsTable $table): string
    {
        $merge = in_array($table, [StatisticsTable::Monthly, StatisticsTable::Yearly], true);
        // The rollups call the "no pay" flag `nopay`; the raw and aggregated tables call it `inventoryId`.
        $inventory = in_array($table, [StatisticsTable::EndpointHourly, StatisticsTable::ProfitHistory], true) ? 'nopay' : 'inventoryId';
        $agg = static fn (string $x): string => $merge ? "sumMerge($x)" : "SUM($x)";
        $state = static fn (string $x): string => $merge ? "finalizeAggregation($x)" : $x;

        $dspIds = implode(', ', PassThroughIds::DSP);
        $sspIds = implode(',', PassThroughIds::SSP);
        $buyer = "IF(has([$dspIds], dspId) AND not has([$sspIds], sspId), sspSpend, dspSpend)";
        $zero = $merge ? "arrayReduce('sumState', [toFloat32(0.0)])" : '0';
        $seller = "multiIf($inventory = 'nopay', $zero, has([$sspIds], sspId), dspSpend, sspSpend)";

        return match ($measure) {
            Measure::dspSpend => $agg($buyer),
            Measure::sspSpend => $agg($seller),
            Measure::grossProfit => $merge ? '('.$agg($buyer).' - '.$agg($seller).')' : 'SUM('.$buyer.' - '.$seller.')',
            Measure::impressions => $merge ? 'sumMerge(impressions)' : "SUM(IF($inventory = 'nopay', 0, impressions))",
            Measure::impressionsGross => 'SUM(impressions)',
            Measure::clicks => $agg('clicks'),
            Measure::bids => $agg('bids'),
            Measure::wins => $agg('wins'),
            Measure::conversions => $agg('conversions'),
            Measure::backfills => $agg('backfills'),
            Measure::requests => $agg('requests'),
            Measure::views => 'SUM(views)',
            Measure::viewsMeasurable => 'SUM(viewsMeasurable)',
            Measure::netRevenue => 'SUM('.$state($buyer).' * ((100 - '.self::REVENUE_SHARE.') / 100) - '.$state($seller).')',
            Measure::swymDeduction => 'SUMIf('.$state('dspSpend').' * '.self::SWYM_MARGIN.' / 100, '.self::SWYM_HAS.')',
            Measure::swymSpend => 'SUMIf(dspSpend, '.self::SWYM_HAS.')',
            Measure::swymWeightedMargin => 'SUM(IF('.self::SWYM_HAS.', dspSpend * '.self::SWYM_MARGIN.', 0))',
            Measure::swymMediaCost => "SUM(dspSpend - (dspSpend * dictGetOrDefault('sa_swym_deals', 'margin', dspDealId, 15) / 100))",
            Measure::uniqueCompanies => "uniqCombined(dictGetString('sa_dsp_account', 'name', toUInt64(dictGetUInt64('sa_dsp', 'account_id', toUInt64(dspId)))))",
        };
    }
}

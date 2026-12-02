<?php

namespace Tests\Unit\Domain\Reporting;

use Exchange\Domain\Reporting\Measure;
use Exchange\Domain\Reporting\Metric;
use Exchange\Domain\Reporting\MetricAggregation;
use Exchange\Domain\Reporting\MetricNotAvailable;
use Exchange\Domain\Reporting\MetricRegistry;
use Exchange\Domain\Reporting\MetricVisibility;
use Exchange\Domain\Reporting\StatisticsTable;
use Exchange\Domain\Shared\PassThroughIds;
use PHPUnit\Framework\TestCase;

/**
 * AC7: every metric is defined once, over base measures, and is known to every table that has those measures.
 */
class MetricRegistryTest extends TestCase
{
    private MetricRegistry $registry;

    protected function setUp(): void
    {
        $this->registry = new MetricRegistry;
    }

    public function test_names_are_unique_across_ids_and_aliases(): void
    {
        $names = [];
        foreach ($this->registry->all() as $metric) {
            foreach ($metric->names() as $name) {
                $this->assertNotContains($name, $names, "'$name' is defined twice");
                $names[] = $name;
            }
        }
    }

    public function test_every_formula_is_written_over_known_measures_only(): void
    {
        $known = array_map(fn (Measure $m) => $m->value, Measure::cases());
        $functions = ['round', 'floor', 'if', 'nullIf', 'toUInt64'];

        foreach ($this->registry->all() as $metric) {
            $formulas = [$metric->formula, ...array_map(fn ($v) => $v->formula, $metric->variants)];
            foreach ($formulas as $formula) {
                preg_match_all('/[A-Za-z_][A-Za-z0-9_]*/', $formula, $m);
                foreach ($m[0] as $token) {
                    $this->assertTrue(in_array($token, $known, true) || in_array($token, $functions, true), "'$token' in {$metric->id} is neither a measure nor an allowed function");
                }
                $this->assertNotSame([], Metric::measuresOf($formula), "{$metric->id} uses no measure");
            }
        }
    }

    public function test_profit_history_net_profit_is_a_named_variant_and_nothing_else_differs(): void
    {
        $netProfit = $this->registry->get('netProfit');

        $this->assertSame('profit-history', $netProfit->variantFor(StatisticsTable::ProfitHistory)?->name);
        $this->assertNotSame($netProfit->formulaFor(StatisticsTable::Platform), $netProfit->formulaFor(StatisticsTable::ProfitHistory));
        $this->assertSame($netProfit->formulaFor(StatisticsTable::Platform), $netProfit->formulaFor(StatisticsTable::Monthly));
        $this->assertSame($netProfit->formulaFor(StatisticsTable::Platform), $netProfit->formulaFor(StatisticsTable::Yearly));

        // Every other metric spells the same formula on every table that can give it.
        foreach ($this->registry->all() as $metric) {
            if (in_array($metric->id, ['netProfit', 'margin'], true)) {
                continue;
            }
            $this->assertSame([], $metric->variants, "{$metric->id} must not have a variant");
        }
    }

    public function test_availability_matches_what_the_legacy_models_could_answer(): void
    {
        $history = ['dspSpend', 'dspspend', 'sspSpend', 'impspend', 'profit', 'netProfit', 'margin', 'impressions', 'ecpmSsp', 'ecpm', 'ecpmDsp', 'uniqueCompaniesCount', 'arpc'];
        $aggregated = [...$history, 'clicks', 'bids', 'conversions', 'backfills', 'requests', 'ctr'];

        $this->assertEqualsCanonicalizing($history, $this->registry->namesFor(StatisticsTable::ProfitHistory));
        $this->assertEqualsCanonicalizing($history, $this->registry->namesFor(StatisticsTable::EndpointHourly));
        $this->assertEqualsCanonicalizing($aggregated, $this->registry->namesFor(StatisticsTable::Monthly));
        $this->assertEqualsCanonicalizing($aggregated, $this->registry->namesFor(StatisticsTable::Yearly));
        $this->assertEqualsCanonicalizing([...$aggregated, 'swymRevshare', 'swymMediaCost', 'viewability', 'nmRate', 'viewabilityTotal'], $this->registry->namesFor(StatisticsTable::Platform));
    }

    public function test_requests_is_not_available_on_profit_history(): void
    {
        $this->assertFalse($this->registry->get('requests')->isAvailableOn(StatisticsTable::ProfitHistory));
        $this->assertFalse($this->registry->get('requests')->isAvailableOn(StatisticsTable::EndpointHourly));
        $this->assertTrue($this->registry->get('requests')->isAvailableOn(StatisticsTable::Platform));
    }

    public function test_unknown_metric_is_not_available(): void
    {
        $this->assertFalse($this->registry->has('nope'));
        $this->expectException(MetricNotAvailable::class);
        $this->registry->get('nope');
    }

    public function test_aliases_resolve_to_the_same_metric(): void
    {
        $this->assertSame($this->registry->get('dspSpend'), $this->registry->get('dspspend'));
        $this->assertSame($this->registry->get('sspSpend'), $this->registry->get('impspend'));
        $this->assertSame($this->registry->get('ecpm'), $this->registry->get('ecpmDsp'));
    }

    public function test_exchange_only_metrics(): void
    {
        foreach (['profit', 'netProfit', 'margin', 'swymRevshare', 'swymMediaCost', 'uniqueCompaniesCount', 'arpc'] as $name) {
            $this->assertSame(MetricVisibility::ExchangeOnly, $this->registry->get($name)->visibility, $name);
        }
        $this->assertSame(MetricVisibility::Everyone, $this->registry->get('impressions')->visibility);
    }

    public function test_arpc_is_spend_per_unique_company(): void
    {
        $arpc = $this->registry->get('arpc');

        $this->assertSame('round(dspSpend / nullIf(uniqueCompanies, 0), 2)', $arpc->formula);
        $this->assertSame(MetricAggregation::Ratio, $arpc->aggregation);
    }

    public function test_pass_through_ids_are_carried_unchanged(): void
    {
        $this->assertSame([7504, 8562, 8563, 1891], PassThroughIds::DSP);
        $this->assertSame([2598, 8299, 8300], PassThroughIds::SSP);
    }
}

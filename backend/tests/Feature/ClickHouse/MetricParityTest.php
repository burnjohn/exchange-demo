<?php

namespace Tests\Feature\ClickHouse;

use Exchange\Domain\Reporting\MetricRegistry;
use Exchange\Domain\Reporting\StatisticsTable;
use Exchange\Infrastructure\ClickHouse\MetricCompiler;
use Exchange\Infrastructure\ClickHouse\Models\PlatformStatistics;
use Exchange\Infrastructure\ClickHouse\Models\PlatformStatisticsEndpointHourly;
use Exchange\Infrastructure\ClickHouse\Models\PlatformStatisticsMonthly;
use Exchange\Infrastructure\ClickHouse\Models\PlatformStatisticsProfitHistory;
use Exchange\Infrastructure\ClickHouse\Models\PlatformStatisticsYearly;
use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SettingsDsp;
use Exchange\Infrastructure\Persistence\Models\SettingsSsp;
use Exchange\Infrastructure\Persistence\Models\SspCompany;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\TestCase;

/**
 * AC7: each metric compiles for every table that has its base measures and gives equal results on the same data,
 * except the named variant (Profit History netProfit, D3). Legacy models read their expressions from the compiler.
 */
class MetricParityTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpClickHouse();
    }

    private function seedStatistics(): void
    {
        $ssp = SettingsSsp::factory()->forCompany(SspCompany::factory()->create())->create();
        $dspA = SettingsDsp::factory()->forCompany(DspCompany::factory()->create())->revenueShare(20)->create();
        $dspB = SettingsDsp::factory()->forCompany(DspCompany::factory()->create())->revenueShare(10)->create();
        $dealId = DB::table('swym_ai_deals')->insertGetId(['name' => 'Deal', 'margin' => 25, 'created_at' => now(), 'updated_at' => now()]);

        $defaults = ['clicks' => 0, 'bids' => 0, 'wins' => 0, 'requests' => 0, 'conversions' => 0, 'backfills' => 0, 'views' => 0, 'viewsMeasurable' => 0, 'dspDealId' => '0'];
        $this->insertStatistics(array_map(fn (array $row): array => [...$defaults, ...$row], [
            ['sspId' => $ssp->id, 'dspId' => $dspA->id, 'dspSpend' => 300, 'sspSpend' => 200, 'impressions' => 1000, 'clicks' => 10, 'bids' => 50, 'wins' => 40, 'requests' => 100, 'conversions' => 1, 'backfills' => 2, 'views' => 400, 'viewsMeasurable' => 800],
            // unpaid inventory: no seller payout (its impressions are 0 here, see the known-drift test below)
            ['sspId' => $ssp->id, 'dspId' => $dspA->id, 'dspSpend' => 40, 'sspSpend' => 30, 'impressions' => 0, 'inventoryId' => 'nopay'],
            // pass-through buyer: the buyer side is the seller spend
            ['sspId' => $ssp->id, 'dspId' => 7504, 'dspSpend' => 100, 'sspSpend' => 70, 'impressions' => 700, 'wins' => 9],
            // pass-through seller: the seller side is the buyer spend
            ['sspId' => 2598, 'dspId' => $dspB->id, 'dspSpend' => 80, 'sspSpend' => 10, 'impressions' => 300],
            // a SWYM deal (swymMediaCost cannot parse an empty deal id, so the others carry '0')
            ['sspId' => $ssp->id, 'dspId' => $dspB->id, 'dspSpend' => 60, 'sspSpend' => 20, 'impressions' => 400, 'dspDealId' => (string) $dealId],
        ]));
    }

    /**
     * @return array<string, array{0: StatisticsTable, 1: class-string}>
     */
    public static function tables(): array
    {
        return [
            'platform' => [StatisticsTable::Platform, PlatformStatistics::class],
            'monthly' => [StatisticsTable::Monthly, PlatformStatisticsMonthly::class],
            'yearly' => [StatisticsTable::Yearly, PlatformStatisticsYearly::class],
            'endpoint-hourly' => [StatisticsTable::EndpointHourly, PlatformStatisticsEndpointHourly::class],
            'profit-history' => [StatisticsTable::ProfitHistory, PlatformStatisticsProfitHistory::class],
        ];
    }

    /**
     * @return array<string, float|null> metric name => value over the whole table
     */
    private function evaluate(StatisticsTable $table, string $model): array
    {
        $compiler = new MetricCompiler;
        $from = $model::getTablePrefix().(new $model)->getTable();
        $values = [];
        foreach ($compiler->compile($table) as $name => $expression) {
            $row = $model::getClient()->select("SELECT $expression AS v FROM $from")->rows();
            $value = $row[0]['v'] ?? null;
            $values[$name] = is_numeric($value) && is_finite((float) $value) ? round((float) $value, 4) : null;
        }

        return $values;
    }

    public function test_every_metric_gives_equal_results_on_every_table_that_has_its_measures(): void
    {
        $this->seedStatistics();
        $registry = new MetricRegistry;

        $results = [];
        foreach (self::tables() as $key => [$table, $model]) {
            $results[$key] = $this->evaluate($table, $model);
            $this->assertNotEmpty($results[$key], "$key compiled no metrics");
        }

        foreach ($registry->all() as $metric) {
            $groups = [];
            foreach (self::tables() as $key => [$table]) {
                if (! $metric->isAvailableOn($table)) {
                    $this->assertArrayNotHasKey($metric->id, $results[$key], "{$metric->id} must not be compiled for $key");

                    continue;
                }
                $this->assertArrayHasKey($metric->id, $results[$key], "{$metric->id} is missing for $key");
                foreach ($metric->names() as $name) {
                    $this->assertSame($results[$key][$metric->id], $results[$key][$name], "alias $name differs from {$metric->id} on $key");
                }
                $groups[$metric->variantFor($table)?->name ?? 'default'][$key] = $results[$key][$metric->id];
            }

            foreach ($groups as $variant => $byTable) {
                $this->assertCount(1, array_unique(array_map('json_encode', $byTable)), "{$metric->id} ($variant) differs between tables: ".json_encode($byTable));
            }
        }
    }

    public function test_the_net_profit_variant_really_differs_where_swym_deals_exist(): void
    {
        $this->seedStatistics();

        $platform = $this->evaluate(StatisticsTable::Platform, PlatformStatistics::class);
        $history = $this->evaluate(StatisticsTable::ProfitHistory, PlatformStatisticsProfitHistory::class);

        $this->assertNotSame($platform['netProfit'], $history['netProfit'], 'the profit-history variant must not deduct SWYM');
    }

    public function test_wins_is_a_summed_count_on_every_table_that_has_bids_and_on_no_other(): void
    {
        $this->seedStatistics();

        foreach (self::tables() as $key => [$table, $model]) {
            $values = $this->evaluate($table, $model);
            if (in_array($key, ['platform', 'monthly', 'yearly'], true)) {
                $this->assertSame(49.0, $values['wins'], "wins on $key");
            } else {
                $this->assertArrayNotHasKey('wins', $values, "$key has no wins");
            }
        }
    }

    /**
     * Characterisation of a legacy drift that needs a product decision (PDR), not a silent fix: the monthly and yearly
     * materialised views keep the impressions of unpaid inventory, every other table zeroes them. Numbers are the
     * contract, so the compiler spells each table as it always was. If this test fails, someone fixed the drift: update
     * the spec and remove it.
     */
    public function test_known_drift_unpaid_impressions_are_counted_on_monthly_and_yearly_only(): void
    {
        $ssp = SettingsSsp::factory()->forCompany(SspCompany::factory()->create())->create();
        $dsp = SettingsDsp::factory()->forCompany(DspCompany::factory()->create())->create();
        $this->insertStatistics([
            ['sspId' => $ssp->id, 'dspId' => $dsp->id, 'dspSpend' => 40, 'sspSpend' => 30, 'impressions' => 500, 'inventoryId' => 'nopay', 'dspDealId' => '0'],
        ]);

        $this->assertSame(0.0, $this->evaluate(StatisticsTable::Platform, PlatformStatistics::class)['impressions']);
        $this->assertSame(0.0, $this->evaluate(StatisticsTable::ProfitHistory, PlatformStatisticsProfitHistory::class)['impressions']);
        $this->assertSame(500.0, $this->evaluate(StatisticsTable::Monthly, PlatformStatisticsMonthly::class)['impressions']);
        $this->assertSame(500.0, $this->evaluate(StatisticsTable::Yearly, PlatformStatisticsYearly::class)['impressions']);
    }

    public function test_wins_is_not_offered_by_the_rollups(): void
    {
        $this->assertNull((new MetricCompiler)->expression('wins', StatisticsTable::EndpointHourly));
        $this->assertNull((new MetricCompiler)->expression('wins', StatisticsTable::ProfitHistory));
        $this->assertSame('SUM(wins)', (new MetricCompiler)->expression('wins', StatisticsTable::Platform));
        $this->assertSame('sumMerge(wins)', (new MetricCompiler)->expression('wins', StatisticsTable::Monthly));
    }

    public function test_models_take_their_metric_expressions_from_the_compiler(): void
    {
        $compiler = new MetricCompiler;
        foreach (self::tables() as [$table, $model]) {
            $columns = $model::getAvailableColumns();
            foreach (array_keys($compiler->compile($table)) as $name) {
                $this->assertContains($name, $columns, "$model does not offer $name");
            }
        }
    }

    public function test_models_no_longer_carry_metric_expressions(): void
    {
        $dir = dirname(__DIR__, 3).'/src/Infrastructure/ClickHouse/Models';
        $files = glob($dir.'/PlatformStatistics*.php');
        $this->assertCount(5, $files);
        foreach ($files as $file) {
            $source = file_get_contents($file);
            $this->assertDoesNotMatchRegularExpression('/sumMerge|SUM\(|SUMIf|uniqCombined|\[7504|\[2598/', $source, basename($file).' still spells a metric expression');
        }
    }
}

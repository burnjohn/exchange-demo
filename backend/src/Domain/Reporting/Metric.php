<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

/**
 * One metric, defined once: a formula over base measures, its unit, aggregation, how the Total row is built
 * and who may see it. The formula uses measure names as operands and plain round/floor/if/nullIf/toUInt64 around them.
 * It is compiled for every statistics table by the infrastructure.
 */
final readonly class Metric
{
    /**
     * @param  list<string>  $aliases  other request names of the same metric
     * @param  list<MetricVariant>  $variants
     * @param  array{0: string, 1: string}|null  $differenceOf  ids of the two metrics this one is composed of
     *                                                            (first minus second); its formula is built from theirs
     */
    public function __construct(
        public string $id,
        public string $formula,
        public MetricUnit $unit,
        public MetricAggregation $aggregation,
        public MetricTotal $total,
        public MetricVisibility $visibility,
        public array $aliases = [],
        public array $variants = [],
        public ?array $differenceOf = null,
    ) {}

    /**
     * @return list<string>
     */
    public function names(): array
    {
        return [$this->id, ...$this->aliases];
    }

    /**
     * The variant that replaces the default formula on this table, if any.
     */
    public function variantFor(StatisticsTable $table): ?MetricVariant
    {
        foreach ($this->variants as $variant) {
            if ($variant->appliesTo($table)) {
                return $variant;
            }
        }

        return null;
    }

    /**
     * The formula this metric has on the table, or null when the table lacks a base measure of it.
     */
    public function formulaFor(StatisticsTable $table): ?string
    {
        $variant = $this->variantFor($table);
        $formula = $variant === null ? $this->formula : $variant->formula;

        foreach (self::measuresOf($formula) as $measure) {
            if (! $table->has($measure)) {
                return null;
            }
        }

        return $formula;
    }

    public function isAvailableOn(StatisticsTable $table): bool
    {
        return $this->formulaFor($table) !== null;
    }

    /**
     * Measures a formula is written over, in order of appearance.
     *
     * @return list<Measure>
     */
    public static function measuresOf(string $formula): array
    {
        preg_match_all('/[A-Za-z_][A-Za-z0-9_]*/', $formula, $matches);

        $measures = [];
        foreach ($matches[0] as $token) {
            $measure = Measure::tryFrom($token);
            if ($measure !== null && ! in_array($measure, $measures, true)) {
                $measures[] = $measure;
            }
        }

        return $measures;
    }
}

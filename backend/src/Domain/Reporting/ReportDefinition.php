<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

use Exchange\Domain\Access\Persona;

/**
 * What a named report may contain: the allow-list for dimensions, metrics, filters and date groups, and the
 * personas that may run it. Everything a client sends is checked against it; nothing else reaches a query.
 */
final readonly class ReportDefinition
{
    /** Suffixes the legacy transformer adds to a requested name (`profitTotal`, `2026-01__profit_percent`, ...). */
    private const array DERIVED_SUFFIXES = [
        'ComparisonDiffNatural', 'ComparisonDiffPercent', 'Comparison', 'PercentFromTotal', 'Total', 'Average', '_percent',
    ];

    /**
     * @param  array<string, MetricVisibility>  $dimensions  name => who may see it
     * @param  list<string>  $metrics  metric names from the registry
     * @param  array<string, MetricVisibility>  $filters  filter name => who may use it
     * @param  list<string|null>  $dateGroups
     * @param  list<Persona>  $personas
     * @param  list<string>  $columnOrder  canonical order of the response keys when it differs from dimensions-then-metrics
     * @param  bool  $pivoted  rows are pivoted per period with Total and Average (the financial report body)
     * @param  StatisticsTable|null  $table  the table every query of the report reads (checked by the table selector,
     *                                       which answers 422 when it cannot give a metric); null = the selector chooses
     */
    public function __construct(
        public string $name,
        public array $dimensions,
        public array $metrics,
        public array $filters,
        public array $dateGroups,
        public array $personas,
        public ?string $forcedDateGroup = null,
        public bool $pivoted = false,
        public bool $showTotals = true,
        public array $columnOrder = [],
        public ?StatisticsTable $table = null,
    ) {}

    public function allowsPersona(Persona $persona): bool
    {
        return in_array($persona, $this->personas, true);
    }

    /**
     * Base name of a response key: `2026-01__profit_percent` and `profitTotal` both give `profit`.
     */
    public static function baseName(string $key): string
    {
        $pos = strrpos($key, '__');
        $base = $pos === false ? $key : substr($key, $pos + 2);
        foreach (self::DERIVED_SUFFIXES as $suffix) {
            if ($base !== $suffix && str_ends_with($base, $suffix)) {
                return substr($base, 0, -strlen($suffix));
            }
        }

        return $base;
    }

    /**
     * Names outside the definition. Empty when the request is inside it.
     *
     * @return array<string, list<string>> request field path => messages
     */
    public function violations(ReportRequest $request): array
    {
        $errors = [];

        foreach ($request->dimensions as $i => $dimension) {
            if (! array_key_exists($dimension, $this->dimensions)) {
                $errors["dimensions.$i"][] = "Dimension \"{$dimension}\" is not part of the {$this->name} report.";
            }
        }
        foreach ($request->metrics as $i => $metric) {
            if (! in_array($metric, $this->metrics, true)) {
                $errors["metrics.$i"][] = "Metric \"{$metric}\" is not part of the {$this->name} report.";
            }
        }
        foreach ($request->filters as $i => $filter) {
            if (! array_key_exists($filter->name, $this->filters)) {
                $errors["filters.$i.name"][] = "Filter \"{$filter->name}\" is not part of the {$this->name} report.";
            }
            if (! in_array($filter->operator, ReportFilter::OPERATORS, true)) {
                $errors["filters.$i.operator"][] = "Operator \"{$filter->operator}\" is not allowed.";
            }
        }
        if (! in_array($request->dateGroup, $this->dateGroups, true)) {
            $errors['dateGroup'][] = 'This date group is not part of the '.$this->name.' report.';
        }
        if ($request->orderField !== null) {
            $known = [...array_keys($this->dimensions), ...$this->metrics];
            if (! in_array($request->orderField, $known, true) && ! in_array(self::baseName($request->orderField), $known, true)) {
                $errors['orderField'][] = 'The order field must be a dimension or metric of the '.$this->name.' report.';
            }
        }

        return $errors;
    }
}

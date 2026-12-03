<?php

namespace Exchange\Infrastructure\ClickHouse;

use Carbon\Carbon;
use Exchange\Infrastructure\ClickHouse\Models\Builder;
use Exchange\Infrastructure\ClickHouse\Models\PlatformStatistics;
use Exchange\Infrastructure\ClickHouse\Models\PlatformStatisticsEndpointHourly;
use Exchange\Infrastructure\ClickHouse\Models\PlatformStatisticsMonthly;
use Exchange\Infrastructure\ClickHouse\Models\PlatformStatisticsProfitHistory;
use Exchange\Infrastructure\ClickHouse\Models\PlatformStatisticsYearly;
use Exchange\Infrastructure\ClickHouse\Query\QueryFilter;
use Exchange\Infrastructure\ClickHouse\Query\StatisticsQuery;
use Exchange\Infrastructure\Persistence\Models\SettingsDsp;
use Exchange\Infrastructure\Persistence\Models\SettingsSsp;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Str;
use Tinderbox\ClickhouseBuilder\Query\Enums\JoinStrict;
use Tinderbox\ClickhouseBuilder\Query\Enums\JoinType;
use Tinderbox\ClickhouseBuilder\Query\Enums\Operator;

class PlatformStatisticRepository
{
    /**
     * @return array<int, string>
     */
    public static function getMetrics(): array
    {
        return [
            'impressions',
            'impspend',
            'sspSpend',
            'dspspend',
            'dspSpend',
            'ecpmSsp',
            'ecpm',
            'ecpmDsp',
            'clicks',
            'ctr',
            'profit',
            'netProfit',
            'ecpmSsp',
            'bids',
            'requests',
            'backfills',
            'conversions',
            'margin',
            'uniqueCompaniesCount',
            'swymMediaCost',
            'viewability',
            'nmRate',
            'viewabilityTotal',
            'swymRevshare',
            'marginEcpm',
        ];
    }

    public function getStatisticsStream(StatisticsQuery $dto): \Generator
    {
        set_time_limit(0);
        $startTime = now();
        $minToWait = $dto->getMaxMinutesToWait();
        $hasRows = false;

        foreach ($this->getStatisticsBuilder($dto)->streamGenerator() as $item) {
            if ($minToWait && $startTime->diffInSeconds(now()) > $minToWait * 60) {
                break;
            }

            $hasRows = true;
            unset($item['tmpColumn']);
            yield $item;
        }

        if (! $hasRows) {
            yield [];
        }
    }

    /**
     * @return LengthAwarePaginator<int, array<string|int, mixed>>
     */
    public function getStatistics(StatisticsQuery $dto): LengthAwarePaginator
    {
        $paginator = $this->getStatisticsBuilder($dto)->paginate($dto->getPage(), $dto->getPerPage());
        $paginator->getCollection()->transform(function ($item) {
            unset($item['tmpColumn']);

            return $item;
        });

        return $paginator;
    }

    private function getStatisticsBuilder(StatisticsQuery $dto): Builder
    {
        $dto = $this->optimizeDto($dto);

        $builder = PlatformStatistics::query()
            ->from($this->getStatisticQuery($dto, $dto->isComparison()), 'periods')
            ->when(! empty($dto->getColumns()), function ($query) use ($dto) {
                $metrics = $this->getMetrics();
                $columns = $dto->getColumns();
                foreach ($columns as $column) {

                    $prefix = $this->getAliasPrefix($column);
                    if ($dto->isComparison() && in_array($column, $metrics)) {
                        $period1 = "periods.{$prefix}{$column}Period1";
                        $period2 = "periods.{$prefix}{$column}Period2";

                        $query->select("$period1 as $column");
                        $query->select("$period2 as {$column}Comparison");
                        $query->select("round($period2 - $period1, 2) as {$column}ComparisonDiffNatural");
                        $query->select("round(if($period1 == 0, 0, ($period2 / $period1 - 1) * 100), 2) as {$column}ComparisonDiffPercent");

                        if (in_array($dto->getOrderField(), ["{$column}Comparison", "{$column}ComparisonDiffNatural", "{$column}ComparisonDiffPercent"])) {
                            $query->orderBy($dto->getOrderField(), $dto->getOrderDirection() ?? 'asc');
                        } elseif ($dto->getOrderField() === $column) {
                            $query->orderBy($column, $dto->getOrderDirection() ?? 'asc');
                        }
                    } elseif ($dto->isComparison()) {
                        $query->select("periods.$column as $column");
                    } else {
                        $query->select("periods.$prefix$column as $column");
                    }

                    if ($dto->getOption('showTotalMetrics')) {
                        if (in_array($column, $metrics)) {
                            $value = $dto->isComparison() ? "periods.{$prefix}{$column}Period1" : "periods.$prefix$column";
                            $total = $dto->isComparison() ? "any(total.$prefix$column)" : "total.$prefix$column";
                            $query->select("round($value / $total * 100, 2)  as {$column}PercentFromTotal");
                            // $query->select("round(total.$prefix$column, 2)  as {$column}Total");

                            if (in_array($dto->getOrderField(), ["{$column}PercentFromTotal", "{$column}PercentFromTotal"])) {
                                $query->orderBy($dto->getOrderField(), $dto->getOrderDirection() ?? 'asc');
                            }
                        }
                    }
                }

                return $query;
            })
            ->when($dto->getOption('showTotalMetrics'), function ($query) use ($dto) {

                $metrics = $this->getMetrics();
                $dtoTotal = clone $dto;
                $columnMetrics = array_intersect($metrics, $dtoTotal->getColumns());
                $columnMetrics = [...$columnMetrics, ...['tmpColumn']];
                $dtoTotal->setColumns($columnMetrics);

                return $query
                    ->join(function ($join) use ($dtoTotal) {
                        $join->table($this->getStatisticQuery($dtoTotal));
                    },
                        JoinStrict::ALL,
                        JoinType::FULL,
                        ['tmpColumn'],
                        false,
                        'total'
                    );
            });

        return $builder;
    }

    protected function getAliasPrefix(string $column): string
    {
        return in_array($column, $this->getMetrics()) ? 'm_' : '';
    }

    protected function getStatisticQuery(StatisticsQuery $dto, bool $isComparison = false): Builder
    {
        $resultRequest = $this->getQuery($dto)
            ->when(! $isComparison && in_array($dto->getOrderField(), $dto->getColumns()), function ($query) use ($dto) {

                $column = $dto->getOrderField();
                $column = $this->getAliasPrefix($column).$column;
                $direction = $dto->getOrderDirection() ?? 'asc';
                $query->orderBy($column, $direction);
            })
            ->when(! empty($dto->getColumns()), function ($query) use ($dto, $isComparison) {
                $columns = $dto->getColumns();
                $metrics = $this->getMetrics();
                foreach ($columns as $column) {

                    $prefix = $this->getAliasPrefix($column);
                    if ($isComparison && in_array($column, $metrics)) {
                        $this->selectComparisonPeriods($query, $dto, $column);
                    } elseif ($column === 'date' || $column === 'dateTime') {
                        $timezone = $dto->getTimezone();
                        $hour = $dto->getAddHour();
                        $dateGroup = $dto->getDateGroup();
                        if (isset($dateGroup) && $dateGroup === 'hour') {
                            $query->select($timezone && $hour ? "addHours(YMDH, $hour) as $column" : "YMDH as $column");
                        } else {
                            $query->select($timezone && $hour ? "toDate(addHours(YMDH, $hour)) as $column" : "toDate(YMD) as $column");
                        }
                    } else {
                        $query->select("$column as $prefix$column");
                    }

                    if (! in_array($column, $metrics)) {
                        $query->groupBy($column);
                        $query->orderBy($column);
                    }

                    if (! $isComparison && in_array($column, ['impspend', 'dspspend', 'sspSpend'])) {
                        $query->orderBy("$prefix$column");
                    }

                    if ($column === 'sspCompanyName' || $column === 'dspCompanyName') {
                        $query->where($column, '!=', 'company_name')->where($column, '!=', '');
                        $query->orderBy("$prefix$column");
                    }

                }

                // if a filter by metric is selected, a column must be selected
                // because the metric filter is used in having()
                // (in comparison mode the having() is on the Period1/Period2 columns)
                $metricsNotSelectedInColumns = array_diff($this->getMetrics(), $dto->getColumns());
                $metricsNotSelectedInColumns = $dto->getFilters()
                    ->filter(fn (QueryFilter $filter) => in_array($filter->getField(), $metricsNotSelectedInColumns))
                    ->map(fn (QueryFilter $filter) => $filter->getField())
                    ->unique()
                    ->toArray();

                foreach ($metricsNotSelectedInColumns as $column) {
                    if ($isComparison) {
                        $this->selectComparisonPeriods($query, $dto, $column);
                    } else {
                        $prefix = $this->getAliasPrefix($column);
                        $query->select("$column as $prefix$column");
                    }
                }
            })
            ->when(true, function ($query) use ($dto, $isComparison) {

                if ($isComparison) {
                    return $this->setComparisonPeriodFilter($query, $dto);
                }

                $from = $dto->getDateFrom()->format('Y-m-d');
                $to = $dto->getDateTo()->format('Y-m-d');
                $timezone = $dto->getTimezone();
                $hour = $dto->getAddHour();

                $dateColumn = 'YMD';
                if ($timezone && $hour) {
                    $dateColumn = "toDate(addHours(YMDH, $hour))";
                    $from = Carbon::parse($from)->toDateString();
                    $query->preWhere('YMD', '>=', Carbon::parse($from)->subDay()->toDateString());

                    $to = Carbon::parse($to)->endOfDay()->toDateString();
                    $query->preWhere('YMD', '<=', Carbon::parse($to)->addDay()->toDateString());
                }

                $query->whereBetween($dateColumn, [$from, $to]);

                return $query;
            })
            ->when($dto->getFilters()->count(), function ($query) use ($dto, $isComparison) {

                /** @var QueryFilter $filter */
                foreach ($dto->getFilters() as $filter) {

                    $value = $filter->getValue();
                    if (is_null($value) || (is_array($value) && count($value) === 0)) {
                        continue;
                    }

                    if (in_array($filter->getField(), $this->getMetrics())) {
                        if (! $isComparison) {
                            $this->setMetricFilter($query, $filter);
                        }

                        continue;
                    }

                    switch ($filter->getField()) {
                        case 'arraySources':
                            $this->setArraySourcesFilter($query, $value);
                            break;

                        case 'sspIntegration':
                            $this->setSspIntegrationFilter($query, $value);
                            break;

                        case 'dspIntegration':
                            $this->setDspIntegrationFilter($query, $value);
                            break;
                        case 'cridCats':
                            $this->setCridCatsFilter($query, $value);
                            break;

                        case 'sspName':
                        case 'dspName':
                            $this->setEndpointNameFilter($query, $filter);
                            break;

                        default:
                            $this->setDefaultFilter($query, $filter);
                    }
                }
            })
            ->when($isComparison, function (Builder $query) use ($dto): void {
                $this->setComparisonMetricFilters($query, $dto);
            });

        return $resultRequest;
    }

    private function setComparisonPeriodFilter(Builder $query, StatisticsQuery $dto): Builder
    {
        $from = $dto->getDateFrom()->format('Y-m-d');
        $to = $dto->getDateTo()->format('Y-m-d');
        $comparisonFrom = $dto->getDateFromComparison()->format('Y-m-d');
        $comparisonTo = $dto->getDateToComparison()->format('Y-m-d');
        $dateColumn = 'YMD';

        if ($dto->getTimezone() && $dto->getAddHour()) {
            $dateColumn = "toDate(addHours(YMDH, {$dto->getAddHour()}))";
            $query
                ->preWhere('YMD', '>=', Carbon::parse(min($from, $comparisonFrom))->subDay()->toDateString())
                ->preWhere('YMD', '<=', Carbon::parse(max($to, $comparisonTo))->addDay()->toDateString());
        }

        [$periodCondition, $comparisonCondition] = $this->getComparisonConditions($query, $dto, $dateColumn);

        return $query
            ->whereRaw("($periodCondition OR $comparisonCondition)");
    }

    private function selectComparisonPeriods(Builder $query, StatisticsQuery $dto, string $column): void
    {
        $prefix = $this->getAliasPrefix($column);
        [$periodCondition, $comparisonCondition] = $this->getComparisonConditions($query, $dto);

        $query
            ->selectConditionalAggregate($column, $periodCondition, "{$prefix}{$column}Period1")
            ->selectConditionalAggregate($column, $comparisonCondition, "{$prefix}{$column}Period2");
    }

    /**
     * @return array{string, string}
     */
    private function getComparisonConditions(Builder $query, StatisticsQuery $dto, ?string $dateColumn = null): array
    {
        $dateColumn ??= $dto->getTimezone() && $dto->getAddHour() ? "toDate(addHours(YMDH, {$dto->getAddHour()}))" : 'YMD';
        $dateColumn = $query->mapColumn($dateColumn, false);

        return [
            "$dateColumn BETWEEN '{$dto->getDateFrom()->format('Y-m-d')}' AND '{$dto->getDateTo()->format('Y-m-d')}'",
            "$dateColumn BETWEEN '{$dto->getDateFromComparison()->format('Y-m-d')}' AND '{$dto->getDateToComparison()->format('Y-m-d')}'",
        ];
    }

    /**
     * @param  array<int, string>  $arraySources
     */
    protected function setArraySourcesFilter(Builder $query, array $arraySources): Builder
    {
        if (count($arraySources) >= 255) {
            return $query->whereIn('appbundle_lower', array_map('strtolower', $arraySources));
        }

        return $query->whereRaw(
            'multiSearchAnyCaseInsensitiveUTF8(if(isApp, source, siteAppName), ['.
            implode(',', array_map(fn ($s) => Str::wrap($s, '\'', '\''), $arraySources))
            .'])',
        );
    }

    protected function setSspIntegrationFilter(Builder $query, string $sspIntegration): Builder
    {
        return $query
            ->when($sspIntegration === 'rtb', function ($query) {
                $query
                    ->where('isPrebid', '!=', 1)
                    ->where('isVast', '!=', 1)
                    ->where('isPow', '!=', 1)
                    ->where('isNimbus', '!=', 1)
                    ->where('isGetPublica', '!=', 1);
            })
            ->when($sspIntegration === 'prebid', function ($query) {
                $query
                    ->where('isPrebid', 1)
                    ->where('isPow', 0);
            })
            ->when($sspIntegration === 'vast', function ($query) {
                $query->where('isVast', 1);
            })
            ->when($sspIntegration === 'pow', function ($query) {
                $query->where('isPow', 1);
            })
            ->when($sspIntegration === 'nimbus', function ($query) {
                $query->where('isNimbus', 1);
            })
            ->when($sspIntegration === 'getPublica', function ($query) {
                $query->where('isGetPublica', 1);
            });
    }

    protected function setDspIntegrationFilter(Builder $query, string $dspIntegration): Builder
    {
        return $query
            ->when($dspIntegration === 'rtb', function ($query) {
                $query->where('usePrebid', '!=', 1)->where('useVast', '!=', 1);
            })
            ->when($dspIntegration === 'prebid', function ($query) {
                $query->where('usePrebid', 1);
            })
            ->when($dspIntegration === 'vast', function ($query) {
                $query->where('useVast', 1);
            });
    }

    /**
     * Endpoint names are typed by people (`pixelwave_publishing_eu_1`, "Pixelwave EU"): LIKE matches a part of the
     * name in any letter case, `%` wildcards are optional. The other operators compare the whole name.
     */
    protected function setEndpointNameFilter(Builder $query, QueryFilter $filter): Builder
    {
        $value = $filter->getValue();
        if ($filter->getOperator() !== Operator::LIKE || ! is_string($value)) {
            return $this->setDefaultFilter($query, $filter);
        }

        $column = $query->mapColumn($filter->getField(), false);
        $needle = trim($value, '%');

        return $query->whereRaw("positionCaseInsensitiveUTF8($column, '$needle') > 0");
    }

    protected function setMetricFilter(Builder $query, QueryFilter $filter): Builder
    {
        $metric = $filter->getField();
        $prefix = $this->getAliasPrefix($metric);

        return $query->having($prefix.$metric, $filter->getOperator(), $filter->getValue());
    }

    /**
     * A row matches when all metric filters pass within the same period: (all on Period1) OR (all on Period2).
     */
    protected function setComparisonMetricFilters(Builder $query, StatisticsQuery $dto): void
    {
        $filters = $dto->getFilters()->filter(fn (QueryFilter $filter): bool => in_array($filter->getField(), $this->getMetrics())
            && ! is_null($filter->getValue())
            && $filter->getValue() !== []);

        if ($filters->isEmpty()) {
            return;
        }

        $query->having(function (Builder $periods) use ($filters): void {
            foreach (['Period1', 'Period2'] as $index => $suffix) {
                $method = $index === 0 ? 'having' : 'orHaving';
                $periods->$method(function (Builder $period) use ($filters, $suffix): void {
                    foreach ($filters as $filter) {
                        $metric = $this->getAliasPrefix($filter->getField()).$filter->getField();
                        $period->having("{$metric}{$suffix}", $filter->getOperator(), $filter->getValue());
                    }
                });
            }
        });
    }

    protected function setDefaultFilter(Builder $query, QueryFilter $filter): Builder
    {
        $field = $filter->getField();
        $value = $filter->getValue();

        return match ($filter->getOperator()) {
            Operator::EQUALS => $query->where($field, $value),
            Operator::NOT_EQUALS => $query->where($field, '!=', $value),
            Operator::IN => $query->whereIn($field, $value),
            Operator::NOT_IN => $query->whereNotIn($field, $value),
            Operator::LIKE => $query->where($field, 'LIKE', $value),
            default => $query->where($field, $filter->getOperator(), $value),
        };
    }

    /**
     * @var (\Closure(?string, list<string>, list<string>, ?Carbon, ?Carbon): array{table: string, resetTimezone: bool})|null
     */
    private static ?\Closure $tableSelector = null;

    /**
     * The table choice lives in the infrastructure layer (TableSelector); the engine takes it as a closure,
     * so the infrastructure installs it here. The closure takes the date group, columns, filter fields and dates
     * and returns the table (a StatisticsTable value) and whether the timezone must be reset to UTC.
     *
     * @param  (\Closure(?string, list<string>, list<string>, ?Carbon, ?Carbon): array{table: string, resetTimezone: bool})|null  $selector
     */
    public static function selectTableUsing(?\Closure $selector): void
    {
        self::$tableSelector = $selector;
    }

    protected function getQuery(StatisticsQuery $dto): Builder
    {
        if (self::$tableSelector === null) {
            throw new \LogicException('No table selector installed; the ClickHouse service provider is not booted.');
        }

        $filterFields = array_values($dto->getFilters()->map(fn ($filter) => $filter->getField())->toArray());
        $selection = (self::$tableSelector)($dto->getDateGroup(), array_values($dto->getColumns()), $filterFields, $dto->getDateFrom(), $dto->getDateTo());

        if ($selection['resetTimezone']) {
            $dto->setTimezone(0);
        }

        return match ($selection['table']) {
            'profit-history' => PlatformStatisticsProfitHistory::query(),
            'endpoint-hourly' => PlatformStatisticsEndpointHourly::query(),
            'yearly' => PlatformStatisticsYearly::query(),
            'monthly' => PlatformStatisticsMonthly::query(),
            default => PlatformStatistics::query(),
        };
    }

    protected function optimizeDto(StatisticsQuery $dto): StatisticsQuery
    {
        if (! $dto->getWithoutGlobalFilters()) {
            $dto->addFilter('dspId', Operator::NOT_EQUALS, 0);
        }

        // tmpColumn is а mandatory field. It is used in JOIN.
        if (! in_array('tmpColumn', $dto->getColumns())) {
            $dto->setColumns([...$dto->getColumns(), 'tmpColumn']);
        }

        // Filters without dictionary usage work faster
        // Therefore, let's replace the filter by company with a filter by endpoints
        $filter = $dto->getFilter('sspCompanyName');
        if ($filter) {
            $operator = in_array($filter->getOperator(), [Operator::NOT_EQUALS, Operator::NOT_IN]) ? Operator::NOT_IN : Operator::IN;
            $values = is_array($filter->getValue()) ? $filter->getValue() : [$filter->getValue()];
            $sspIds = SettingsSsp::whereHas('company', fn ($q) => $q->whereIn('name', $values))->pluck('id')->toArray();
            $filter->setField('sspId');
            $filter->setValue($sspIds);
            $filter->setOperator($operator);
        }

        $filter = $dto->getFilter('sspCompanyId');
        if ($filter && in_array($filter->getOperator(), [Operator::IN, Operator::NOT_IN])) {
            $operator = in_array($filter->getOperator(), [Operator::NOT_EQUALS, Operator::NOT_IN]) ? Operator::NOT_IN : Operator::IN;
            $sspIds = SettingsSsp::whereHas('company', fn ($q) => $q->whereIn('id', (array) $filter->getValue()))->pluck('id')->toArray();
            $filter->setField('sspId');
            $filter->setValue($sspIds);
            $filter->setOperator($operator);
        }

        $filter = $dto->getFilter('dspCompanyName');
        if ($filter) {
            $operator = in_array($filter->getOperator(), [Operator::NOT_EQUALS, Operator::NOT_IN]) ? Operator::NOT_IN : Operator::IN;
            $values = is_array($filter->getValue()) ? $filter->getValue() : [$filter->getValue()];
            $sspIds = SettingsDsp::whereHas('company', fn ($q) => $q->whereIn('name', $values))->pluck('id')->toArray();
            $filter->setField('dspId');
            $filter->setValue($sspIds);
            $filter->setOperator($operator);
        }

        $filter = $dto->getFilter('dspCompanyId');
        if ($filter && in_array($filter->getOperator(), [Operator::IN, Operator::NOT_IN])) {
            $operator = in_array($filter->getOperator(), [Operator::NOT_EQUALS, Operator::NOT_IN]) ? Operator::NOT_IN : Operator::IN;
            $sspIds = SettingsDsp::whereHas('company', fn ($q) => $q->whereIn('id', (array) $filter->getValue()))->pluck('id')->toArray();
            $filter->setField('dspId');
            $filter->setValue($sspIds);
            $filter->setOperator($operator);
        }

        return $dto;
    }

    /**
     * @param  list<string>|string  $value
     */
    private function setCridCatsFilter(Builder $query, array|string $value): Builder
    {
        return $query
            ->when(is_array($value), function ($query) use ($value) {
                /** @var list<string> $value */
                $valueStr = '['.collect($value)->map(fn ($item) => "'$item'")->implode(',').']';
                $query->whereRaw("hasAny(splitByChar(',' , cridCats), $valueStr)");
            })
            ->when(is_string($value), function ($query) use ($value) {
                /** @var string $value */
                $query->whereRaw("has(splitByChar(',' , cridCats), $value)");
            });

    }
}

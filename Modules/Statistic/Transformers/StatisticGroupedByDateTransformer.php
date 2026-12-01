<?php

namespace Modules\Statistic\Transformers;

use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Pagination\LengthAwarePaginator;
use Modules\Statistic\DTO\QueryFiltersDTO;
use Modules\Statistic\Repositories\PlatformStatisticRepository;

class StatisticGroupedByDateTransformer
{
    /**
     * @param  LengthAwarePaginator<int, array<string|int, mixed>>  $paginator
     * @return LengthAwarePaginator<int, array<string|int, mixed>>
     */
    public static function transform(LengthAwarePaginator $paginator, QueryFiltersDTO $dto): LengthAwarePaginator
    {
        if ($paginator->isEmpty()) {
            return $paginator;
        }
        $items = $paginator->items();
        $itemsGroupedByDate = [];
        $dateColumns = ['date', 'dateMonth', 'dateTime', 'dateWeek', 'dateQuarter', 'dateYear'];
        $dimensionColumnsTotalFinReport = [
            'sspCompanyName',
            'dspCompanyName',
            'region',
        ];
        $dimensionColumnsTotalProfitReport = [
            'sspIntegration',
            'dspIntegration',
            'dspWorkingAccountManager',
            'sspWorkingAccountManager',
            'dspWorkingSalesManager',
            'sspWorkingSalesManager',
        ];
        $nullableDisplayColumns = [
            'sspCompanyDateLost',
            'dspCompanyDateLost',
            'dspCompanyStatus',
            'sspCompanyStatus',
            'dspCompanyCountry',
            'sspCompanyCountry',
        ];
        $metrics = array_filter(array_keys($items[0]), fn ($key) => in_array($key, PlatformStatisticRepository::getMetrics()));
        $dimensions = array_filter(array_keys($items[0]), fn ($key) => ! in_array($key, [...$metrics, ...$dateColumns]));
        $dateKey = array_filter(array_keys($items[0]), fn ($key) => in_array($key, $dateColumns))[0];
        $columnDate = array_filter($dto->getColumns(), fn ($i) => str_contains($i, 'date'))[0];
        $dates = self::getListDates($dto->getDateFrom(), $dto->getDateTo(), $columnDate);
        $countPeriods = count($dates);
        $separator = '__';

        // metrics
        foreach ($items as $item) {
            $key = implode('_', array_intersect_key($item, array_flip($dimensions)));
            if (! array_key_exists($key, $itemsGroupedByDate)) {
                $itemsGroupedByDate[$key] = [];
                foreach ($dimensions as $dimension) {
                    $itemsGroupedByDate[$key][$dimension] = $item[$dimension];
                }
            }

            foreach ($dates as $date) {
                foreach ($metrics as $metric) {
                    $itemsGroupedByDate[$key][$date.$separator.$metric] = $itemsGroupedByDate[$key][$date.$separator.$metric] ?? 0;
                    $item[$date.$separator.'profit_percent'] = 0;
                    $item[$date.$separator.'netProfit_percent'] = 0;
                }
            }

            foreach ($metrics as $metric) {
                $itemsGroupedByDate[$key][$item[$dateKey].$separator.$metric] = $itemsGroupedByDate[$key][$item[$dateKey].$separator.$metric] + $item[$metric];
                $itemsGroupedByDate[$key][$metric.'Total'] = ($itemsGroupedByDate[$key][$metric.'Total'] ?? 0) + $item[$metric];
            }
        }

        $itemsGroupedByDate = array_values($itemsGroupedByDate);
        $profitTotal = array_sum(array_column($itemsGroupedByDate, 'profitTotal'));

        // percent & total
        $dates = array_values($dates);
        foreach ($itemsGroupedByDate as &$item) {
            foreach ($dates as $index => $date) {
                if ($index == 0) {
                    continue;
                }

                $previous = $item[$dates[$index - 1].$separator.'profit'];
                $current = $item[$date.$separator.'profit'];
                $item[$date.$separator.'profit_percent'] = $previous ? round((($current - $previous) / $previous) * 100, 2) : 100;

                $previous = $item[$dates[$index - 1].$separator.'netProfit'];
                $current = $item[$date.$separator.'netProfit'];
                $item[$date.$separator.'netProfit_percent'] = $previous ? round((($current - $previous) / $previous) * 100, 2) : 100;

                foreach ($metrics as $metric) {
                    $item[$date.$separator.$metric] = round($item[$date.$separator.$metric], 2);
                    $item[$metric.'Total'] = round($item[$metric.'Total'], 2);
                }
            }

            $nonZeroPeriods = count(array_filter($dates, function ($date) use ($item, $separator) {
                return ($item[$date.$separator.'profit'] ?? 0) > 0;
            }));

            foreach ($metrics as $metric) {
                $divider = $nonZeroPeriods ?: 1;
                $item[$metric.'Average'] = round($item[$metric.'Total'] / $divider, 2);
            }

            $item['marginAverage'] = round($item['profitTotal'] / ($item['dspSpendTotal'] ?: 1) * 100, 2);
            $item['shareAverage'] = round($item['profitTotal'] / $profitTotal * 100, 2);
        }

        // total
        $total = [];
        $keys = array_keys($itemsGroupedByDate[0]);
        $isTotalKey = false;
        foreach ($keys as $key) {
            if (in_array($key, $dimensions)) {
                if (in_array($key, $dimensionColumnsTotalProfitReport)) {
                    $total[$key] = 'Total';
                    $isTotalKey = true;
                } elseif (! $isTotalKey && in_array($key, $dimensionColumnsTotalFinReport)) {
                    $total[$key] = 'Total';
                } else {
                    $total[$key] = '';
                }
            } else {
                $total[$key] = round(array_sum(array_column($itemsGroupedByDate, $key)), 2);
            }
        }

        $total['marginAverage'] = round((float) $total['marginAverage'] / count($itemsGroupedByDate), 2);
        $total['shareAverage'] = round((float) $total['shareAverage'] / count($itemsGroupedByDate), 2);

        foreach ($metrics as $metric) {
            $total[$metric.'Average'] = round((float) $total[$metric.'Average'] / count($itemsGroupedByDate), 2);
        }

        foreach ($dates as $index => $date) {
            if ($index == 0) {
                continue;
            }

            $previous = (float) $total[$dates[$index - 1].$separator.'profit'];
            $current = (float) $total[$date.$separator.'profit'];
            $total[$date.$separator.'profit_percent'] = $previous ? round((($current - $previous) / $previous) * 100, 2) : 100;

            $previous = (float) $total[$dates[$index - 1].$separator.'netProfit'];
            $current = (float) $total[$date.$separator.'netProfit'];
            $total[$date.$separator.'netProfit_percent'] = $previous ? round((($current - $previous) / $previous) * 100, 2) : 100;
        }

        // Display nullable or empty columns
        foreach ($itemsGroupedByDate as &$item) {
            foreach ($nullableDisplayColumns as $column) {
                if (array_key_exists($column, $item) && ($item[$column] === null || $item[$column] === '')) {
                    $item[$column] = '-';
                }
            }
        }
        unset($item);

        // sort
        usort($itemsGroupedByDate, function ($a, $b) {
            return $b['profitTotal'] <=> $a['profitTotal'];
        });

        $itemsGroupedByDate[] = $total;

        return new LengthAwarePaginator(
            $itemsGroupedByDate,
            $paginator->total(),
            $paginator->perPage(),
            $paginator->currentPage()
        );
    }

    /**
     * @return array<int, string>
     */
    public static function getListDates(Carbon $start, Carbon $end, string $columnDate): array
    {
        $listDates = [];
        $period = CarbonPeriod::create($start, '1 day', $end);

        foreach ($period as $date) {

            $dateFormated = match ($columnDate) {
                'dateQuarter' => $date->format('Y').'-Q'.$date->quarter,
                'dateMonth' => $date->format('Y-m'),
                'dateWeek' => $date->format('o-W'),
                'dateYear' => $date->format('Y'),
                default => $date->format('Y-m-d'),
            };

            $listDates[$dateFormated] = true;
        }

        return array_keys($listDates);
    }
}

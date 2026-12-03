<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting\Reports;

/**
 * Shapes the endpoint rows the statistics return: drops idle endpoints, orders the rows and builds the Total row.
 * Pure: no query, no formula; the numbers come from the statistics as they are.
 */
final class EndpointPerformanceRows
{
    /** Keys of a row that identify the endpoint; everything else is a number. */
    private const array IDENTITY = [...EndpointPerformance::SUPPLY_DIMENSIONS, ...EndpointPerformance::DEMAND_DIMENSIONS];

    /**
     * Endpoints that neither showed an impression nor moved money on either side in the period.
     *
     * @param  list<array<string, mixed>>  $rows
     * @return list<array<string, mixed>>
     */
    public static function withoutIdle(array $rows): array
    {
        return array_values(array_filter(
            $rows,
            fn (array $row): bool => (float) ($row['impressions'] ?? 0) > 0
                || (float) ($row['sspSpend'] ?? 0) != 0.0
                || (float) ($row['dspSpend'] ?? 0) != 0.0,
        ));
    }

    /**
     * Orders by a column, then by endpoint name. Without an order field: by the spend of the rows' side, largest first.
     *
     * @param  list<array<string, mixed>>  $rows
     * @return list<array<string, mixed>>
     */
    public static function sort(array $rows, ?string $field, string $direction, bool $demandSide): array
    {
        $field ??= $demandSide ? 'dspSpend' : 'sspSpend';
        $name = $demandSide ? 'dspName' : 'sspName';
        $sign = $direction === 'asc' ? 1 : -1;

        usort($rows, function (array $a, array $b) use ($field, $name, $sign): int {
            $x = $a[$field] ?? null;
            $y = $b[$field] ?? null;
            $order = is_numeric($x) && is_numeric($y) ? (float) $x <=> (float) $y : strcasecmp((string) $x, (string) $y);

            return ($sign * $order) ?: strcasecmp((string) ($a[$name] ?? ''), (string) ($b[$name] ?? ''));
        });

        return $rows;
    }

    /**
     * The Total row over all rows (not only the current page). Counts and money add up; a ratio does not add up
     * across endpoints, so its Total is the mean over the endpoints.
     *
     * @param  list<array<string, mixed>>  $rows
     * @return array<string, mixed>|null null when there are no rows
     */
    public static function total(array $rows): ?array
    {
        if ($rows === []) {
            return null;
        }

        $total = [];
        foreach (array_keys($rows[0]) as $key) {
            if (in_array($key, self::IDENTITY, true)) {
                $total[$key] = str_ends_with($key, 'Name') ? 'Total' : null;

                continue;
            }

            $values = array_map(fn (array $row): float => (float) ($row[$key] ?? 0), $rows);
            $total[$key] = in_array($key, EndpointPerformance::RATIO_METRICS, true)
                ? round(array_sum($values) / count($values), 2)
                : round(array_sum($values), 2);
        }

        return $total;
    }
}

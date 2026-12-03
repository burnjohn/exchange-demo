<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting\Reports;

use Exchange\Domain\Reporting\MetricRegistry;
use Exchange\Domain\Reporting\ReportFilter;
use InvalidArgumentException;

/**
 * Builds the by-company rows from per-account sums. Pure: the sums come from the statistics, the accounts and
 * labels from the company directory, so a rename changes `companyName` and nothing else. No metric is spelled here:
 * the four sums are the registry's `sspSpend`, `dspSpend`, `profit` and `netProfit`, and a composed metric is
 * evaluated from the operands the registry names for it.
 *
 * A group is a company, a side, an endpoint or a counterpart of a company, or all of them together (no dimension).
 * A side the group does not have is null, never 0.
 *
 * @phpstan-type Sums array{sold: float, bought: float, profit: float, netProfit: float, impressions: float, ratios: array<string, array{num: float, den: float}>}
 * @phpstan-type Group array{dims: array<string, mixed>, seller: bool, buyer: bool, sums: Sums, periods: array<string, Sums>, label: string}
 */
final class ByCompanyRows
{
    /** Metrics that are sums (or differences of sums); the others are ratios, combined from weighted sums. */
    public const array ADDITIVE = ['sspSpend', 'dspSpend', 'profit', 'netProfit', 'netProfitDeduction', 'netBoughtSold', 'impressions'];

    /**
     * @param  list<SideFact>  $facts
     * @param  list<string>  $dimensions  non-date dimensions, in request order
     * @param  list<ReportFilter>  $filters
     * @param  string|null  $onlyCompany  a company key: the request is the actor's own company (a cabinet)
     * @return array<string, Group> by group identity
     */
    public static function groups(CompanyUniverse $universe, array $facts, array $dimensions, array $filters, ?string $onlyCompany = null): array
    {
        $byCompany = array_intersect($dimensions, ByCompany::COMPANY_DIMENSIONS) !== [];
        $bySide = in_array('side', $dimensions, true);
        $byEndpoint = array_intersect($dimensions, ByCompany::ENDPOINT_DIMENSIONS) !== [];
        $byCounterpart = array_intersect($dimensions, ByCompany::COUNTERPART_DIMENSIONS) !== [];

        $net = [];
        foreach ($facts as $fact) {
            $key = $universe->keyOfAccount($fact->side, $fact->accountId);
            if ($key !== null) {
                $net[$key] = ($net[$key] ?? 0.0) + $fact->netProfit;
            }
        }

        $companyPasses = function (string $key) use ($universe, $filters, $net, $byCompany, $onlyCompany): bool {
            if ($onlyCompany !== null && $key !== $onlyCompany) {
                return false;
            }
            foreach ($filters as $filter) {
                $ok = match ($filter->name) {
                    'companyId' => self::compare($filter->operator, $universe->id($key), $filter->value),
                    'accountManagerId' => self::managerPasses($filter, $universe->managers($key)),
                    // The loss-making filter belongs to a table of companies; the Total ignores it.
                    'netProfit' => ! $byCompany || self::compare($filter->operator, round($net[$key] ?? 0.0, 2), $filter->value),
                    default => true,
                };
                if (! $ok) {
                    return false;
                }
            }

            return true;
        };

        $groups = [];
        if (! $bySide && ! $byEndpoint && ! $byCounterpart) {
            // One row per company, or one row for everything: seeded so that a company without activity still has its row.
            foreach ($byCompany ? $universe->keys() : [''] as $key) {
                if ($key === '' || $companyPasses($key)) {
                    $groups[$key] = self::newGroup(
                        $key === '' ? [] : self::companyDims($universe, $key, $dimensions),
                        $key === '' || $universe->hasSeller($key),
                        $key === '' || $universe->hasBuyer($key),
                        $key === '' ? 'ZZZ' : $universe->name($key),
                    );
                }
            }
        }

        foreach ($facts as $fact) {
            $company = $universe->keyOfAccount($fact->side, $fact->accountId);
            if ($company === null || ! $companyPasses($company) || ! self::sidePasses($filters, $fact->side)) {
                continue;
            }

            $identity = [];
            $dims = [];
            if ($byCompany) {
                $identity[] = $company;
                $dims += self::companyDims($universe, $company, $dimensions);
            }
            if ($bySide) {
                $identity[] = $fact->side;
                $dims['side'] = $fact->side;
            }
            if ($byEndpoint) {
                $identity[] = $fact->side.$fact->endpointId;
                $dims += array_intersect_key([
                    'endpointId' => $fact->endpointId,
                    'endpointSide' => $fact->side,
                    'endpointRegion' => $fact->endpointRegion,
                    'endpointProtocol' => $fact->endpointProtocol,
                ], array_flip($dimensions));
            }
            $label = $universe->name($company);
            if ($byCounterpart) {
                $other = $universe->keyOfAccount($fact->side === SideFact::SELLER ? SideFact::BUYER : SideFact::SELLER, (int) $fact->counterpartAccountId);
                if ($other === null || $other === $company) {
                    continue; // self-trade is not a counterpart; the company's own totals are unchanged
                }
                $identity[] = $other;
                $dims += array_intersect_key(['counterpartCompanyId' => $universe->id($other), 'counterpartCompanyName' => $universe->name($other)], array_flip($dimensions));
                $label = $universe->name($other);
            }
            $key = implode('|', $identity);

            $groups[$key] ??= self::newGroup(array_replace(array_flip(self::order($dimensions)), $dims), false, false, $label);
            $groups[$key]['dims'] = array_replace(array_flip(self::order($dimensions)), $groups[$key]['dims'], $dims);
            if ($byCompany && $key === $company) {
                $groups[$key]['seller'] = $universe->hasSeller($company);
                $groups[$key]['buyer'] = $universe->hasBuyer($company);
            } else {
                $groups[$key]['seller'] = $groups[$key]['seller'] || $fact->side === SideFact::SELLER;
                $groups[$key]['buyer'] = $groups[$key]['buyer'] || $fact->side === SideFact::BUYER;
            }
            self::add($groups[$key]['sums'], $fact);
            if ($fact->period !== null) {
                $groups[$key]['periods'][$fact->period] ??= self::zero();
                self::add($groups[$key]['periods'][$fact->period], $fact);
            }
        }

        return $groups;
    }

    /**
     * @param  array<string, Group>  $groups
     * @param  array<string, Group>|null  $comparison  the same groups over the comparison window
     * @param  list<string>  $metrics  request names, in request order
     * @param  list<string>|null  $periods  the period columns (every period of the window), null without a date dimension
     * @return list<array<string, mixed>>
     */
    public static function rows(array $groups, ?array $comparison, array $metrics, ?array $periods, MetricRegistry $registry, ?string $orderField, string $direction): array
    {
        $rows = [];
        foreach ($groups as $identity => $group) {
            $row = $group['dims'];
            if ($periods !== null) {
                foreach ($metrics as $metric) {
                    foreach ($periods as $period) {
                        $row["{$period}__{$metric}"] = self::value($metric, $group['periods'][$period] ?? self::zero(), $group, $registry);
                    }
                }
            }
            if ($periods === null || $comparison !== null) {
                foreach ($metrics as $metric) {
                    $row[$metric] = self::value($metric, $group['sums'], $group, $registry);
                }
            }
            if ($comparison !== null) {
                foreach ($metrics as $metric) {
                    $row["{$metric}Comparison"] = self::value($metric, ($comparison[$identity]['sums'] ?? self::zero()), $group, $registry);
                }
            }
            $rows[] = ['label' => $group['label'], 'row' => $row, 'sort' => self::sortValue($orderField ?? (in_array('netProfit', $metrics, true) ? 'netProfit' : ($metrics[0] ?? '')), $group, $comparison[$identity]['sums'] ?? self::zero(), $registry)];
        }

        return self::sort($rows, $direction);
    }

    /**
     * What a row is ordered by: a dimension, a metric of the window or a metric of the comparison window.
     *
     * @param  Group  $group
     * @param  Sums  $comparison
     */
    private static function sortValue(string $field, array $group, array $comparison, MetricRegistry $registry): mixed
    {
        if (array_key_exists($field, $group['dims'])) {
            return $group['dims'][$field];
        }
        $compared = str_ends_with($field, 'Comparison');
        $name = $compared ? substr($field, 0, -10) : $field;
        if (! $registry->has($name) || ! (in_array($name, self::ADDITIVE, true) || isset(SideFact::RATIO_WEIGHTS[$name]))) {
            return null;
        }

        return self::value($name, $compared ? $comparison : $group['sums'], $group, $registry);
    }

    /**
     * @param  list<array{label: string, row: array<string, mixed>, sort: mixed}>  $rows
     * @return list<array<string, mixed>>
     */
    private static function sort(array $rows, string $direction): array
    {
        $sign = $direction === 'asc' ? 1 : -1;
        usort($rows, function (array $a, array $b) use ($sign): int {
            $x = $a['sort'];
            $y = $b['sort'];
            if (($x === null) !== ($y === null)) {
                return $x === null ? 1 : -1;
            }

            return ($sign * ($x <=> $y)) ?: strcasecmp($a['label'], $b['label']);
        });

        return array_map(fn (array $r): array => $r['row'], $rows);
    }

    /**
     * @param  Sums  $sums
     * @param  Group  $group
     */
    private static function value(string $name, array $sums, array $group, MetricRegistry $registry): ?float
    {
        $metric = $registry->get($name);
        if ($metric->differenceOf !== null) {
            [$minuend, $subtrahend] = $metric->differenceOf;

            return round((self::value($minuend, $sums, $group, $registry) ?? 0.0) - (self::value($subtrahend, $sums, $group, $registry) ?? 0.0), 2);
        }

        return match ($metric->id) {
            'sspSpend' => $group['seller'] ? round($sums['sold'], 2) : null,
            'dspSpend' => $group['buyer'] ? round($sums['bought'], 2) : null,
            'profit' => round($sums['profit'], 2),
            'netProfit' => round($sums['netProfit'], 2),
            'impressions' => (float) round($sums['impressions']),
            default => isset(SideFact::RATIO_WEIGHTS[$name]) ? self::ratio($sums['ratios'][$name] ?? null) : throw new InvalidArgumentException("The metric {$metric->id} cannot be built from sums."),
        };
    }

    /**
     * @param  list<string>  $dimensions
     * @return array<string, mixed>
     */
    private static function companyDims(CompanyUniverse $universe, string $key, array $dimensions): array
    {
        $values = ['companyId' => $universe->id($key), 'companyName' => $universe->name($key), 'companySides' => $universe->sidesLabel($key)];

        return array_intersect_key($values, array_flip($dimensions));
    }

    /**
     * Output dimensions in request order, the date ones left out (they become period columns).
     *
     * @param  list<string>  $dimensions
     * @return list<string>
     */
    private static function order(array $dimensions): array
    {
        return array_values(array_diff($dimensions, array_keys(ByCompany::PERIOD_DIMENSIONS)));
    }

    /**
     * @param  array<string, mixed>  $dims
     * @return Group
     */
    private static function newGroup(array $dims, bool $seller, bool $buyer, string $label): array
    {
        return ['dims' => $dims, 'seller' => $seller, 'buyer' => $buyer, 'sums' => self::zero(), 'periods' => [], 'label' => $label];
    }

    /**
     * @return Sums
     */
    private static function zero(): array
    {
        return ['sold' => 0.0, 'bought' => 0.0, 'profit' => 0.0, 'netProfit' => 0.0, 'impressions' => 0.0, 'ratios' => []];
    }

    /**
     * A ratio of the group from the ratios of its facts, each weighted by what it is a ratio of: the sums decide,
     * never an average of percentages.
     *
     * @param  array{num: float, den: float}|null  $parts
     */
    private static function ratio(?array $parts): ?float
    {
        return $parts === null || $parts['den'] <= 0.0 ? null : round($parts['num'] / $parts['den'], 2);
    }

    /**
     * @param  Sums  $sums
     */
    private static function add(array &$sums, SideFact $fact): void
    {
        $sums[$fact->side === SideFact::SELLER ? 'sold' : 'bought'] += $fact->spend;
        $sums['profit'] += $fact->profit;
        $sums['netProfit'] += $fact->netProfit;
        $sums['impressions'] += $fact->impressions;
        foreach ($fact->ratios as $name => $ratio) {
            $sums['ratios'][$name]['num'] = ($sums['ratios'][$name]['num'] ?? 0.0) + $ratio['value'] * $ratio['weight'];
            $sums['ratios'][$name]['den'] = ($sums['ratios'][$name]['den'] ?? 0.0) + $ratio['weight'];
        }
    }

    /**
     * @param  list<ReportFilter>  $filters
     */
    private static function sidePasses(array $filters, string $side): bool
    {
        foreach ($filters as $filter) {
            if ($filter->name === 'side' && ! self::compare($filter->operator, $side, $filter->value)) {
                return false;
            }
        }

        return true;
    }

    /**
     * A company belongs to a manager when one of its accounts does; "not that manager" means none of them is.
     *
     * @param  list<int>  $managers
     */
    private static function managerPasses(ReportFilter $filter, array $managers): bool
    {
        $negative = in_array($filter->operator, ['!=', 'NOT IN'], true);
        if ($negative) {
            foreach ($managers as $manager) {
                if (! self::compare($filter->operator, $manager, $filter->value)) {
                    return false;
                }
            }

            return true;
        }
        foreach ($managers as $manager) {
            if (self::compare($filter->operator, $manager, $filter->value)) {
                return true;
            }
        }

        return false;
    }

    /** One comparison of an allow-listed operator; a missing value (null) matches nothing. */
    public static function compare(string $operator, mixed $actual, mixed $expected): bool
    {
        if ($actual === null) {
            return false;
        }
        $same = fn (mixed $a, mixed $b): bool => is_numeric($a) && is_numeric($b) ? (float) $a === (float) $b : (string) $a === (string) $b;

        return match ($operator) {
            '=' => $same($actual, $expected),
            '!=' => ! $same($actual, $expected),
            '<' => $actual < $expected,
            '<=' => $actual <= $expected,
            '>' => $actual > $expected,
            '>=' => $actual >= $expected,
            'IN' => array_reduce((array) $expected, fn (bool $found, mixed $v): bool => $found || $same($actual, $v), false),
            'NOT IN' => ! array_reduce((array) $expected, fn (bool $found, mixed $v): bool => $found || $same($actual, $v), false),
            default => false,
        };
    }
}

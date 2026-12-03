<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting\Reports;

/**
 * Builds the by-company rows from per-account sums. Pure: the sums come from the statistics, the accounts and
 * labels from the company repository, so a rename changes `companyName` and nothing else.
 *
 * An account without a company still has statistics; it gets a row of its own (`companyId` null, the account name
 * as label) so that the sums over all rows reconcile with the seller payout and the buyer spend.
 */
final class ByCompanyRows
{
    /**
     * @param  array<int, int|null>  $supplyCompany  supply account id => company id
     * @param  array<int, int|null>  $demandCompany  demand account id => company id
     * @param  array<int, string>  $supplyNames  supply account id => account name (label of a company-less account)
     * @param  array<int, string>  $demandNames
     * @param  array<int, string>  $companyNames  company id => label
     * @param  array<int, array{spend: float, netProfit: float}>  $sold  by supply account id
     * @param  array<int, array{spend: float, netProfit: float}>  $bought  by demand account id
     * @return list<array{companyId: ?int, companyName: string, sides: list<string>, sold: ?float, bought: ?float, netProfit: float}>
     */
    public static function build(
        array $supplyCompany,
        array $demandCompany,
        array $supplyNames,
        array $demandNames,
        array $companyNames,
        array $sold,
        array $bought,
    ): array {
        /** @var array<string, array{companyId: ?int, companyName: string, sold: ?float, bought: ?float, netProfit: float}> $rows */
        $rows = [];
        foreach ($companyNames as $id => $name) {
            $rows["c$id"] = ['companyId' => $id, 'companyName' => $name, 'sold' => null, 'bought' => null, 'netProfit' => 0.0];
        }

        foreach ($supplyCompany as $accountId => $companyId) {
            $key = $companyId !== null && isset($companyNames[$companyId]) ? "c$companyId" : "s$accountId";
            $rows[$key] ??= ['companyId' => null, 'companyName' => $supplyNames[$accountId] ?? '', 'sold' => null, 'bought' => null, 'netProfit' => 0.0];
            $rows[$key]['sold'] = ($rows[$key]['sold'] ?? 0.0) + ($sold[$accountId]['spend'] ?? 0.0);
            $rows[$key]['netProfit'] += $sold[$accountId]['netProfit'] ?? 0.0;
        }
        foreach ($demandCompany as $accountId => $companyId) {
            $key = $companyId !== null && isset($companyNames[$companyId]) ? "c$companyId" : "d$accountId";
            $rows[$key] ??= ['companyId' => null, 'companyName' => $demandNames[$accountId] ?? '', 'sold' => null, 'bought' => null, 'netProfit' => 0.0];
            $rows[$key]['bought'] = ($rows[$key]['bought'] ?? 0.0) + ($bought[$accountId]['spend'] ?? 0.0);
            $rows[$key]['netProfit'] += $bought[$accountId]['netProfit'] ?? 0.0;
        }

        $result = [];
        foreach ($rows as $row) {
            if ($row['sold'] === null && $row['bought'] === null) {
                continue; // a company without any account has nothing to report
            }
            $result[] = [
                'companyId' => $row['companyId'],
                'companyName' => $row['companyName'],
                'sides' => [...($row['sold'] !== null ? ['seller'] : []), ...($row['bought'] !== null ? ['buyer'] : [])],
                'sold' => $row['sold'] === null ? null : round($row['sold'], 2),
                'bought' => $row['bought'] === null ? null : round($row['bought'], 2),
                'netProfit' => round($row['netProfit'], 2),
            ];
        }

        return $result;
    }

    /**
     * Orders by a column (nulls last, then by label), default net profit descending.
     *
     * @param  list<array<string, mixed>>  $rows
     * @return list<array<string, mixed>>
     */
    public static function sort(array $rows, ?string $field, string $direction): array
    {
        $field = in_array($field, ['companyName', 'sold', 'bought', 'netProfit'], true) ? $field : 'netProfit';
        $sign = $direction === 'asc' ? 1 : -1;
        usort($rows, function (array $a, array $b) use ($field, $sign): int {
            if (($a[$field] === null) !== ($b[$field] === null)) {
                return $a[$field] === null ? 1 : -1;
            }

            return ($sign * ($a[$field] <=> $b[$field])) ?: strcasecmp((string) $a['companyName'], (string) $b['companyName']);
        });

        return $rows;
    }
}

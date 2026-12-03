<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting\Reports;

/**
 * Which accounts make which company. A company is a key: `c<id>` for a company with an id, `s<account>` or
 * `d<account>` for an account without one (it still has statistics, so it gets a row of its own and the sums
 * reconcile with the seller payout and the buyer spend). Names are labels; ids identify.
 */
final class CompanyUniverse
{
    /** @var array<string, array{id: ?int, name: string, seller: bool, buyer: bool, managers: list<int>}> */
    private array $companies = [];

    /** @var array<int, string> */
    private array $supplyKey = [];

    /** @var array<int, string> */
    private array $demandKey = [];

    /**
     * @param  array<int, int|null>  $supplyCompany  supply account id => company id
     * @param  array<int, int|null>  $demandCompany  demand account id => company id
     * @param  array<int, string>  $supplyNames  supply account id => account name (label of a company-less account)
     * @param  array<int, string>  $demandNames
     * @param  array<int, string>  $companyNames  company id => label
     * @param  array<int, int|null>  $supplyManager  supply account id => account manager id
     * @param  array<int, int|null>  $demandManager
     */
    public function __construct(
        array $supplyCompany,
        array $demandCompany,
        array $supplyNames,
        array $demandNames,
        array $companyNames,
        array $supplyManager = [],
        array $demandManager = [],
    ) {
        foreach ($supplyCompany as $account => $company) {
            $key = $this->keyOf('s', $account, $company, $companyNames, $supplyNames);
            $this->supplyKey[$account] = $key;
            $this->companies[$key]['seller'] = true;
            $this->addManager($key, $supplyManager[$account] ?? null);
        }
        foreach ($demandCompany as $account => $company) {
            $key = $this->keyOf('d', $account, $company, $companyNames, $demandNames);
            $this->demandKey[$account] = $key;
            $this->companies[$key]['buyer'] = true;
            $this->addManager($key, $demandManager[$account] ?? null);
        }
    }

    /**
     * @param  array<int, string>  $companyNames
     * @param  array<int, string>  $accountNames
     */
    private function keyOf(string $prefix, int $account, ?int $company, array $companyNames, array $accountNames): string
    {
        $linked = $company !== null && isset($companyNames[$company]);
        $key = $linked ? "c$company" : "$prefix$account";
        $this->companies[$key] ??= [
            'id' => $linked ? $company : null,
            'name' => $linked ? $companyNames[$company] : ($accountNames[$account] ?? ''),
            'seller' => false,
            'buyer' => false,
            'managers' => [],
        ];

        return $key;
    }

    private function addManager(string $key, ?int $manager): void
    {
        if ($manager !== null && ! in_array($manager, $this->companies[$key]['managers'], true)) {
            $this->companies[$key]['managers'][] = $manager;
        }
    }

    /** The company key of an account, or null when the account is not known (statistics of an unknown id are ignored). */
    public function keyOfAccount(string $side, int $account): ?string
    {
        return $side === SideFact::SELLER ? ($this->supplyKey[$account] ?? null) : ($this->demandKey[$account] ?? null);
    }

    /**
     * @return list<string>
     */
    public function keys(): array
    {
        return array_keys($this->companies);
    }

    public function id(string $key): ?int
    {
        return $this->companies[$key]['id'];
    }

    public function name(string $key): string
    {
        return $this->companies[$key]['name'];
    }

    public function hasSeller(string $key): bool
    {
        return $this->companies[$key]['seller'];
    }

    public function hasBuyer(string $key): bool
    {
        return $this->companies[$key]['buyer'];
    }

    /**
     * @return list<int>
     */
    public function managers(string $key): array
    {
        return $this->companies[$key]['managers'];
    }

    /** `buyer`, `seller` or `buyer,seller`. */
    public function sidesLabel(string $key): string
    {
        return implode(',', [...($this->hasBuyer($key) ? ['buyer'] : []), ...($this->hasSeller($key) ? ['seller'] : [])]);
    }

    /**
     * Account ids of the companies with these ids, per side (to narrow a query to them).
     *
     * @param  list<int>  $companyIds
     * @return list<int>
     */
    public function accountsOf(string $side, array $companyIds): array
    {
        $accounts = [];
        foreach ($side === SideFact::SELLER ? $this->supplyKey : $this->demandKey as $account => $key) {
            if (in_array($this->companies[$key]['id'], $companyIds, true)) {
                $accounts[] = $account;
            }
        }

        return $accounts;
    }
}

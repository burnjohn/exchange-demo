<?php

declare(strict_types=1);

namespace Exchange\Domain\Company;

/** Port: companies, their accounts and the confirmed links. Implemented over MySQL in Infrastructure. */
interface CompanyRepository
{
    public function supplyAccount(int $id): ?SupplyAccount;

    public function demandAccount(int $id): ?DemandAccount;

    /** @return list<SupplyAccount> */
    public function supplyAccounts(): array;

    /** @return list<DemandAccount> */
    public function demandAccounts(): array;

    /** @return list<CompanyLink> oldest first */
    public function links(): array;

    /** @return list<Company> one per company id, with the accounts on each side */
    public function companies(): array;

    /**
     * Stores the link and makes both accounts belong to one company: the supply account's company, which is
     * created when the supply account has none. The demand account's former company is removed when nothing
     * else points to it.
     *
     * @throws AccountAlreadyLinked
     */
    public function saveLink(int $supplyAccountId, int $demandAccountId, string $linkedBy, \DateTimeImmutable $linkedAt): CompanyLink;

    /** Changes the label and nothing else. @throws UnknownAccount when there is no such company */
    public function rename(int $companyId, string $name): void;
}

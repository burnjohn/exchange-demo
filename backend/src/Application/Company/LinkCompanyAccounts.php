<?php

declare(strict_types=1);

namespace Exchange\Application\Company;

use DateTimeImmutable;
use Exchange\Domain\Access\Actor;
use Exchange\Domain\Company\AccountAlreadyLinked;
use Exchange\Domain\Company\CompanyLink;
use Exchange\Domain\Company\CompanyRepository;
use Exchange\Domain\Company\UnknownAccount;

/** A person confirms that a supply and a demand account are one company. The link stores who and when. */
final class LinkCompanyAccounts
{
    use EnsuresExchange;

    public function __construct(private readonly CompanyRepository $companies) {}

    /**
     * @throws CompanyAccessDenied
     * @throws UnknownAccount
     * @throws AccountAlreadyLinked
     */
    public function handle(Actor $actor, int $supplyAccountId, int $demandAccountId): CompanyLink
    {
        $this->ensureExchange($actor);

        if ($this->companies->supplyAccount($supplyAccountId) === null) {
            throw UnknownAccount::supply($supplyAccountId);
        }
        if ($this->companies->demandAccount($demandAccountId) === null) {
            throw UnknownAccount::demand($demandAccountId);
        }

        return $this->companies->saveLink($supplyAccountId, $demandAccountId, $actor->label, new DateTimeImmutable);
    }
}

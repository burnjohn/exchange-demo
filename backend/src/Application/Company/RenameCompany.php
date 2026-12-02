<?php

declare(strict_types=1);

namespace Exchange\Application\Company;

use Exchange\Domain\Access\Actor;
use Exchange\Domain\Company\CompanyRepository;
use Exchange\Domain\Company\UnknownAccount;

/** Changes the label of a company. Reports keep the same numbers: they refer to the company by id. */
final class RenameCompany
{
    use EnsuresExchange;

    public function __construct(private readonly CompanyRepository $companies) {}

    /**
     * @throws CompanyAccessDenied
     * @throws UnknownAccount
     */
    public function handle(Actor $actor, int $companyId, string $name): void
    {
        $this->ensureExchange($actor);

        $this->companies->rename($companyId, trim($name));
    }
}

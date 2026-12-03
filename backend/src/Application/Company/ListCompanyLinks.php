<?php

declare(strict_types=1);

namespace Exchange\Application\Company;

use Exchange\Domain\Access\Actor;
use Exchange\Domain\Company\CompanyLink;
use Exchange\Domain\Company\CompanyRepository;

final class ListCompanyLinks
{
    use EnsuresExchange;

    public function __construct(private readonly CompanyRepository $companies) {}

    /**
     * @return list<CompanyLink>
     *
     * @throws CompanyAccessDenied
     */
    public function handle(Actor $actor): array
    {
        $this->ensureExchange($actor);

        return $this->companies->links();
    }
}

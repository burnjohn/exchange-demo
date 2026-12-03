<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\Auth;

use Exchange\Domain\Access\Actor;
use Exchange\Domain\Access\ActorResolver;
use Exchange\Domain\Access\CompanyDirectory;
use Exchange\Domain\Access\Persona;
use Exchange\Domain\Company\CompanyRepository;
use Exchange\Domain\Shared\PassThroughIds;

/**
 * Demo actor selection from X-Persona and X-Company-Id. Honoured only while DEMO_PERSONA_SWITCHER is on;
 * a sign-in replaces this class and nothing else.
 */
final class PersonaSwitcherResolver implements ActorResolver
{
    public function __construct(
        private readonly CompanyDirectory $directory,
        private readonly bool $enabled,
        private readonly CompanyRepository $companies,
    ) {}

    public function resolve(?string $persona, ?string $companyId): ?Actor
    {
        if (! $this->enabled || $persona === null) {
            return null;
        }

        $persona = Persona::tryFrom(strtolower(trim($persona)));
        if ($persona === null) {
            return null;
        }
        if ($persona === Persona::Exchange) {
            return Actor::exchange();
        }
        if ($companyId === null || ! ctype_digit(trim($companyId))) {
            return null;
        }

        $id = (int) trim($companyId);
        // The pass-through accounts are the exchange's own: they have no cabinet (assumption A6).
        if (in_array($id, $persona === Persona::Buyer ? PassThroughIds::DSP : PassThroughIds::SSP, true)) {
            return null;
        }
        $name = $this->directory->nameOf($persona, $id);
        if ($name === null) {
            return null;
        }

        $sides = $this->sidesOf($persona, $id);

        return $persona === Persona::Buyer ? Actor::buyer($id, $name, $sides) : Actor::seller($id, $name, $sides);
    }

    /**
     * The sides the actor's company trades on, from the accounts linked to it. An account without a company trades
     * on its own side only.
     *
     * @return list<Persona>
     */
    private function sidesOf(Persona $persona, int $accountId): array
    {
        $account = $persona === Persona::Buyer ? $this->companies->demandAccount($accountId) : $this->companies->supplyAccount($accountId);
        foreach ($this->companies->companies() as $company) {
            if ($account?->companyId !== null && $company->id === $account->companyId) {
                return [...($company->demand !== null ? [Persona::Buyer] : []), ...($company->supply !== null ? [Persona::Seller] : [])];
            }
        }

        return [$persona];
    }
}

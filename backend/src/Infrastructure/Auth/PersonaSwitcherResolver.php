<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\Auth;

use Exchange\Domain\Access\Actor;
use Exchange\Domain\Access\ActorResolver;
use Exchange\Domain\Access\CompanyDirectory;
use Exchange\Domain\Access\Persona;

/**
 * Demo actor selection from X-Persona and X-Company-Id. Honoured only while DEMO_PERSONA_SWITCHER is on;
 * a sign-in replaces this class and nothing else.
 */
final class PersonaSwitcherResolver implements ActorResolver
{
    public function __construct(
        private readonly CompanyDirectory $companies,
        private readonly bool $enabled,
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
        $name = $this->companies->nameOf($persona, $id);
        if ($name === null) {
            return null;
        }

        return $persona === Persona::Buyer ? Actor::buyer($id, $name) : Actor::seller($id, $name);
    }
}

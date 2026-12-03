<?php

declare(strict_types=1);

namespace Exchange\Domain\Access;

/**
 * Port: turns what the request carries into an actor. Null means "nobody is asking" (HTTP 401).
 */
interface ActorResolver
{
    public function resolve(?string $persona, ?string $companyId): ?Actor;
}

<?php

declare(strict_types=1);

namespace Exchange\Application\Access;

use Exchange\Domain\Access\Actor;
use Exchange\Domain\Access\ActorResolver;

final class GetCurrentActor
{
    public function __construct(private readonly ActorResolver $resolver) {}

    /** Null when nobody is asking: the caller answers 401. */
    public function handle(?string $persona, ?string $companyId): ?Actor
    {
        return $this->resolver->resolve($persona, $companyId);
    }
}

<?php

declare(strict_types=1);

namespace Exchange\Application\Company;

use Exchange\Domain\Access\Actor;

trait EnsuresExchange
{
    /** @throws CompanyAccessDenied */
    private function ensureExchange(Actor $actor): void
    {
        if (! $actor->isExchange()) {
            throw CompanyAccessDenied::forPersona($actor->persona->value);
        }
    }
}

<?php

declare(strict_types=1);

namespace Exchange\Application\Company;

use RuntimeException;

/** Company links and suggestions are exchange-only: they show both sides of a company. */
final class CompanyAccessDenied extends RuntimeException
{
    public static function forPersona(string $persona): self
    {
        return new self("A {$persona} cannot manage company links.");
    }
}

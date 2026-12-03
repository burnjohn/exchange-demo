<?php

declare(strict_types=1);

namespace Exchange\Application\Reporting;

use RuntimeException;

/** "What changed" shows other companies' net profit: exchange only (HTTP 403 for a buyer or seller). */
final class CompanyChangesNotAllowed extends RuntimeException
{
    public static function forPersona(string $persona): self
    {
        return new self("A {$persona} cannot read what changed for other companies.");
    }
}

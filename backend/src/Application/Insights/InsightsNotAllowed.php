<?php

declare(strict_types=1);

namespace Exchange\Application\Insights;

use RuntimeException;

/** Acknowledgements are the exchange's own notes about other companies: exchange only (HTTP 403). */
final class InsightsNotAllowed extends RuntimeException
{
    public static function forPersona(string $persona): self
    {
        return new self("A {$persona} cannot read or write acknowledgements.");
    }
}

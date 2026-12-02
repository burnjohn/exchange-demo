<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

/** No such report, or the persona has no such report (HTTP 404). */
final class UnknownReport extends \DomainException
{
    public static function named(string $name): self
    {
        return new self("Unknown report \"{$name}\".");
    }
}

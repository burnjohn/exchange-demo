<?php

declare(strict_types=1);

namespace Exchange\Application\Reference;

/** No such list (HTTP 404). */
final class UnknownReference extends \DomainException
{
    public static function named(string $name): self
    {
        return new self("Unknown reference list \"{$name}\".");
    }
}

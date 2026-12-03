<?php

declare(strict_types=1);

namespace Exchange\Application\Reference;

/** The list exists but not for this persona (HTTP 422). */
final class ReferenceNotAvailable extends \DomainException
{
    public static function forPersona(string $name, string $persona): self
    {
        return new self("The list \"{$name}\" is not available to a {$persona}.");
    }
}

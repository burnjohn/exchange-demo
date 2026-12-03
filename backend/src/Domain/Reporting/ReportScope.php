<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

use Exchange\Domain\Access\Persona;

/**
 * "Only this company" - set by the access policy from the actor, never from request input.
 */
final readonly class ReportScope
{
    public function __construct(
        public Persona $side,
        public int $companyId,
    ) {}
}

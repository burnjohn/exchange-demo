<?php

declare(strict_types=1);

namespace Exchange\Domain\Access;

/**
 * Port: the companies a buyer or seller can act for (by id; the name is only a label).
 */
interface CompanyDirectory
{
    /** Name of the company of that side, or null when there is no such company. */
    public function nameOf(Persona $persona, int $companyId): ?string;
}

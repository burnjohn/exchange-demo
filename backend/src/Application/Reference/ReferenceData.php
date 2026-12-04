<?php

declare(strict_types=1);

namespace Exchange\Application\Reference;

use Exchange\Domain\Access\Persona;

/**
 * Port: the lists the filter controls are filled from. Shapes are the legacy ones (a paginator envelope for
 * companies and managers, plain lists for the rest).
 */
interface ReferenceData
{
    /**
     * @param  int|null  $onlyCompanyId  limit to one company (a buyer's or seller's own)
     * @return array<string, mixed>
     */
    public function companies(Persona $side, ?int $onlyCompanyId = null): array;

    /**
     * @return list<array{name: string, code: string}>
     */
    public function integrationTypes(Persona $side): array;

    /**
     * @return array<string, mixed>
     */
    public function managers(): array;

    /**
     * @return list<array{code: string, name: string}>
     */
    public function countries(): array;

    /**
     * @return list<array{code: int, name: string}>
     */
    public function deviceTypes(): array;

    /**
     * @return array<int|string, mixed>
     */
    public function countryGroups(): array;

    /**
     * @return list<string>
     */
    public function companyStatuses(): array;

    /**
     * @return list<string>
     */
    public function companyPotentials(): array;
}

<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\Persistence;

use Exchange\Domain\Access\CompanyDirectory;
use Exchange\Domain\Access\Persona;
use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SspCompany;

final class ReferenceCompanyDirectory implements CompanyDirectory
{
    public function nameOf(Persona $persona, int $companyId): ?string
    {
        $company = match ($persona) {
            Persona::Buyer => DspCompany::query()->find($companyId),
            Persona::Seller => SspCompany::query()->find($companyId),
            Persona::Exchange => null,
        };

        return $company?->name;
    }
}

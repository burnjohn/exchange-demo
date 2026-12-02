<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\Persistence;

use App\Models\DspCompany;
use App\Models\SspCompany;
use Exchange\Domain\Access\CompanyDirectory;
use Exchange\Domain\Access\Persona;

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

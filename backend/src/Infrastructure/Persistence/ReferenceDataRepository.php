<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\Persistence;

use Exchange\Application\Reference\ReferenceData;
use Exchange\Domain\Access\Persona;
use Exchange\Domain\Reporting\Traffic;
use Exchange\Infrastructure\Persistence\Enums\CompanyPotential;
use Exchange\Infrastructure\Persistence\Enums\CompanyStatus;
use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SettingsDsp;
use Exchange\Infrastructure\Persistence\Models\SettingsSsp;
use Exchange\Infrastructure\Persistence\Models\SspCompany;
use Exchange\Infrastructure\Persistence\Models\User;

/** Filter lists from MySQL and config, in the shapes the legacy endpoints returned. */
final class ReferenceDataRepository implements ReferenceData
{
    public function companies(Persona $side, ?int $onlyCompanyId = null): array
    {
        $query = $side === Persona::Seller ? SspCompany::query() : DspCompany::query();
        if ($onlyCompanyId !== null) {
            $query->whereKey($onlyCompanyId);
        }

        return $query->orderBy('name')->paginate(perPage: 1000)->toArray();
    }

    public function integrationTypes(Persona $side): array
    {
        if ($side === Persona::Seller) {
            return [
                ['name' => ' Open RTB', 'code' => SettingsSsp::INTEGRATION_RTB],
                ['name' => ' Prebid', 'code' => SettingsSsp::INTEGRATION_PREBID],
                ['name' => ' VAST', 'code' => SettingsSsp::INTEGRATION_VAST],
                ['name' => ' GetPublica', 'code' => SettingsSsp::INTEGRATION_GETPUBLICA],
                ['name' => ' Nimbus', 'code' => SettingsSsp::INTEGRATION_NIMBUS],
                ['name' => ' Pow', 'code' => SettingsSsp::INTEGRATION_POW],
            ];
        }

        return [
            ['name' => ' Open RTB', 'code' => SettingsDsp::INTEGRATION_RTB],
            ['name' => ' Prebid', 'code' => SettingsDsp::INTEGRATION_PREBID],
            ['name' => ' VAST', 'code' => SettingsDsp::INTEGRATION_VAST],
        ];
    }

    public function managers(): array
    {
        return User::query()
            ->with([
                'accountListSsp:id,name,account_manager_id',
                'accountListDsp:id,name,account_manager_id',
                'bizdevListSsp:id,name,manager_id',
                'bizdevListDsp:id,name,manager_id',
            ])
            ->orderBy('name')
            ->paginate(perPage: 1000)
            ->toArray();
    }

    /**
     * @return list<array{code: string, name: string}>
     */
    public function countries(): array
    {
        // The legacy endpoint returned a code => name map; the contract says a list, so each country is an object.
        $countries = [];
        foreach (config('countries.countries') as $code => $name) {
            $countries[] = ['code' => (string) $code, 'name' => $name];
        }

        return $countries;
    }

    /**
     * @return list<array{code: int, name: string}>
     */
    public function deviceTypes(): array
    {
        $types = [];
        foreach (Traffic::deviceNames() as $code => $name) {
            $types[] = ['code' => $code, 'name' => $name];
        }

        return $types;
    }

    public function countryGroups(): array
    {
        return config('countries.groups');
    }

    public function companyStatuses(): array
    {
        return array_column(CompanyStatus::cases(), 'value');
    }

    public function companyPotentials(): array
    {
        return array_column(CompanyPotential::cases(), 'value');
    }
}

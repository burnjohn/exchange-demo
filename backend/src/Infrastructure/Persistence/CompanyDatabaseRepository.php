<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\Persistence;

use DateTimeImmutable;
use Exchange\Domain\Company\AccountAlreadyLinked;
use Exchange\Domain\Company\Company;
use Exchange\Domain\Company\CompanyLink;
use Exchange\Domain\Company\CompanyRepository;
use Exchange\Domain\Company\DemandAccount;
use Exchange\Domain\Company\SupplyAccount;
use Exchange\Domain\Company\UnknownAccount;
use Illuminate\Support\Facades\DB;

/** MySQL adapter of the company port: `companies`, `ssp_companies` (supply), `dsp_companies` (demand), `company_links`. */
final class CompanyDatabaseRepository implements CompanyRepository
{
    public function supplyAccount(int $id): ?SupplyAccount
    {
        $row = DB::table('ssp_companies')->where('id', $id)->first(['id', 'name', 'company_id']);

        return $row === null ? null : $this->supply($row);
    }

    public function demandAccount(int $id): ?DemandAccount
    {
        $row = DB::table('dsp_companies')->where('id', $id)->first(['id', 'name', 'company_id']);

        return $row === null ? null : $this->demand($row);
    }

    public function supplyAccounts(): array
    {
        return DB::table('ssp_companies')->orderBy('id')->get(['id', 'name', 'company_id'])
            ->map(fn (object $row): SupplyAccount => $this->supply($row))->all();
    }

    public function demandAccounts(): array
    {
        return DB::table('dsp_companies')->orderBy('id')->get(['id', 'name', 'company_id'])
            ->map(fn (object $row): DemandAccount => $this->demand($row))->all();
    }

    public function links(): array
    {
        return DB::table('company_links')->orderBy('id')->get()
            ->map(fn (object $row): CompanyLink => new CompanyLink(
                (int) $row->company_id,
                (int) $row->supply_account_id,
                (int) $row->demand_account_id,
                (string) $row->linked_by,
                new DateTimeImmutable((string) $row->linked_at),
            ))->all();
    }

    public function companies(): array
    {
        $supply = [];
        foreach ($this->supplyAccounts() as $account) {
            if ($account->companyId !== null) {
                $supply[$account->companyId] = $account;
            }
        }
        $demand = [];
        foreach ($this->demandAccounts() as $account) {
            if ($account->companyId !== null) {
                $demand[$account->companyId] = $account;
            }
        }

        return DB::table('companies')->orderBy('id')->get(['id', 'name'])
            ->map(fn (object $row): Company => new Company((int) $row->id, (string) $row->name, $supply[$row->id] ?? null, $demand[$row->id] ?? null))
            ->all();
    }

    public function saveLink(int $supplyAccountId, int $demandAccountId, string $linkedBy, DateTimeImmutable $linkedAt): CompanyLink
    {
        return DB::transaction(function () use ($supplyAccountId, $demandAccountId, $linkedBy, $linkedAt): CompanyLink {
            $supply = DB::table('ssp_companies')->where('id', $supplyAccountId)->lockForUpdate()->first(['id', 'name', 'company_id']);
            $demand = DB::table('dsp_companies')->where('id', $demandAccountId)->lockForUpdate()->first(['id', 'name', 'company_id']);
            if ($supply === null) {
                throw UnknownAccount::supply($supplyAccountId);
            }
            if ($demand === null) {
                throw UnknownAccount::demand($demandAccountId);
            }
            if (DB::table('company_links')->where('supply_account_id', $supplyAccountId)->exists()) {
                throw AccountAlreadyLinked::for('supply', $supplyAccountId);
            }
            if (DB::table('company_links')->where('demand_account_id', $demandAccountId)->exists()) {
                throw AccountAlreadyLinked::for('demand', $demandAccountId);
            }

            $now = now();
            $companyId = $supply->company_id !== null
                ? (int) $supply->company_id
                : DB::table('companies')->insertGetId(['name' => $supply->name, 'created_at' => $now, 'updated_at' => $now]);
            DB::table('ssp_companies')->where('id', $supplyAccountId)->update(['company_id' => $companyId]);
            DB::table('dsp_companies')->where('id', $demandAccountId)->update(['company_id' => $companyId]);

            $former = $demand->company_id === null ? null : (int) $demand->company_id;
            if ($former !== null && $former !== $companyId && ! $this->hasAccounts($former)) {
                DB::table('companies')->where('id', $former)->delete();
            }

            DB::table('company_links')->insert([
                'company_id' => $companyId,
                'supply_account_id' => $supplyAccountId,
                'demand_account_id' => $demandAccountId,
                'linked_by' => $linkedBy,
                'linked_at' => $linkedAt->format('Y-m-d H:i:s'),
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            return new CompanyLink($companyId, $supplyAccountId, $demandAccountId, $linkedBy, $linkedAt);
        });
    }

    public function rename(int $companyId, string $name): void
    {
        if (DB::table('companies')->where('id', $companyId)->update(['name' => $name, 'updated_at' => now()]) === 0
            && ! DB::table('companies')->where('id', $companyId)->exists()) {
            throw UnknownAccount::company($companyId);
        }
    }

    private function hasAccounts(int $companyId): bool
    {
        return DB::table('ssp_companies')->where('company_id', $companyId)->exists()
            || DB::table('dsp_companies')->where('company_id', $companyId)->exists();
    }

    private function supply(object $row): SupplyAccount
    {
        return new SupplyAccount((int) $row->id, (string) $row->name, $row->company_id === null ? null : (int) $row->company_id);
    }

    private function demand(object $row): DemandAccount
    {
        return new DemandAccount((int) $row->id, (string) $row->name, $row->company_id === null ? null : (int) $row->company_id);
    }
}

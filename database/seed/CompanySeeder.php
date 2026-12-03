<?php

namespace Database\Seeders;

use Exchange\Infrastructure\Persistence\Enums\CompanyStatus;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Company identity on top of the existing accounts. Runs after the reference data and the statistics, uses no
 * random numbers and writes no statistics rows: every number in the reports and the golden snapshots stays.
 *
 * - every supply and demand account gets a company (one company per account, named like the account);
 * - the pairs in {@see self::LINKS} are confirmed as one company on both sides (a stored link with author and date);
 * - one linked company is renamed: its label no longer equals either account name, the numbers do not change;
 * - one demand account is a spelling variant of a supply account and is not linked yet, so SuggestLinks finds it.
 */
class CompanySeeder extends Seeder
{
    public const string LINKED_BY = 'Demo seed';

    /** Demand account that differs from a supply account only in spelling. It has no endpoints, so no statistics. */
    public const string SPELLING_VARIANT_DEMAND = 'Pixel Wave Publishing';

    /**
     * supply account, demand account, company label (null - the supply account name)
     *
     * @var array<int, array{0: string, 1: string, 2: ?string}>
     */
    public const array LINKS = [
        ['Pixelwave Publishing', 'BrightBid', 'BrightBid'],
        ['BlueOrbit Media', 'Apex Demand', null],
        ['Vertex Sports', 'Falcon Programmatic', null],
        ['Appetite Games', 'Cobalt DSP', null],
        ['NorthPeak News', 'Delta Reach', null],
        ['Granite Finance Daily', 'Evergreen Ads', 'Granite Evergreen Group'],
    ];

    /** The renamed company: it was created under the supply account name and renamed afterwards. */
    public const string RENAMED_FROM = 'Granite Finance Daily';

    public const string RENAMED_TO = 'Granite Evergreen Group';

    public function run(): void
    {
        $now = now();

        DB::table('dsp_companies')->insert([
            'name' => self::SPELLING_VARIANT_DEMAND,
            'potential' => null,
            'status' => CompanyStatus::Unactivated->value,
            'country' => 'GBR',
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        foreach (['ssp_companies', 'dsp_companies'] as $accounts) {
            foreach (DB::table($accounts)->orderBy('id')->get(['id', 'name']) as $account) {
                $companyId = DB::table('companies')->insertGetId(['name' => $account->name, 'created_at' => $now, 'updated_at' => $now]);
                DB::table($accounts)->where('id', $account->id)->update(['company_id' => $companyId]);
            }
        }

        foreach (self::LINKS as [$supply, $demand, $label]) {
            $this->link($supply, $demand, $label, $now);
        }
    }

    private function link(string $supply, string $demand, ?string $label, \DateTimeInterface $now): void
    {
        $supplyAccount = DB::table('ssp_companies')->where('name', $supply)->first(['id', 'company_id']);
        $demandAccount = DB::table('dsp_companies')->where('name', $demand)->first(['id', 'company_id']);

        DB::table('dsp_companies')->where('id', $demandAccount->id)->update(['company_id' => $supplyAccount->company_id]);
        DB::table('companies')->where('id', $demandAccount->company_id)->delete();

        DB::table('company_links')->insert([
            'company_id' => $supplyAccount->company_id,
            'supply_account_id' => $supplyAccount->id,
            'demand_account_id' => $demandAccount->id,
            'linked_by' => self::LINKED_BY,
            'linked_at' => $now,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        if ($label !== null && $label !== $supply) {
            DB::table('companies')->where('id', $supplyAccount->company_id)->update(['name' => $label, 'updated_at' => (clone $now)->modify('+1 minute')]);
        }
    }
}

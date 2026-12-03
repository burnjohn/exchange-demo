<?php

namespace Database\Tests;

use Database\Seeders\CompanySeeder;
use Database\Seeders\ReferenceDataSeeder;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * The cases the demo seed must keep (AC22): companies on both sides, a renamed company, a spelling-variant pair.
 * Statistics are not seeded here: the company seeder must not touch them (the golden suite pins the numbers).
 */
class SeedCasesTest extends TestCase
{
    use DatabaseTruncation;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(ReferenceDataSeeder::class);
        $this->seed(CompanySeeder::class);
    }

    public function test_every_account_has_a_company(): void
    {
        $this->assertSame(0, DB::table('ssp_companies')->whereNull('company_id')->count());
        $this->assertSame(0, DB::table('dsp_companies')->whereNull('company_id')->count());
    }

    public function test_at_least_five_companies_have_both_accounts_with_a_stored_link(): void
    {
        $both = DB::table('companies as c')
            ->join('ssp_companies as s', 's.company_id', '=', 'c.id')
            ->join('dsp_companies as d', 'd.company_id', '=', 'c.id')
            ->count();

        $this->assertGreaterThanOrEqual(5, $both);
        $this->assertSame($both, DB::table('company_links')->count());
        $this->assertSame(0, DB::table('company_links')->whereNull('linked_by')->orWhereNull('linked_at')->count());
    }

    public function test_one_company_is_renamed_and_keeps_its_accounts(): void
    {
        $company = DB::table('companies')->where('name', CompanySeeder::RENAMED_TO)->first();

        $this->assertNotNull($company);
        $this->assertTrue(DB::table('ssp_companies')->where('company_id', $company->id)->where('name', CompanySeeder::RENAMED_FROM)->exists());
        $this->assertSame(0, DB::table('ssp_companies')->where('company_id', $company->id)->where('name', $company->name)->count());
        $this->assertSame(0, DB::table('dsp_companies')->where('company_id', $company->id)->where('name', $company->name)->count());
    }

    public function test_a_spelling_variant_pair_exists_and_is_not_linked(): void
    {
        $variant = DB::table('dsp_companies')->where('name', CompanySeeder::SPELLING_VARIANT_DEMAND)->first();

        $this->assertNotNull($variant);
        $this->assertFalse(DB::table('company_links')->where('demand_account_id', $variant->id)->exists());
        $this->assertSame('pixelwavepublishing', $this->normalized(CompanySeeder::SPELLING_VARIANT_DEMAND));
        $this->assertTrue(DB::table('ssp_companies')->get()->contains(fn ($s): bool => $this->normalized($s->name) === 'pixelwavepublishing'));
    }

    public function test_the_seed_adds_no_endpoints_for_the_new_account(): void
    {
        $variant = DB::table('dsp_companies')->where('name', CompanySeeder::SPELLING_VARIANT_DEMAND)->first();

        $this->assertNotNull($variant);
        $this->assertSame(0, DB::table('dsp_settings')->where('account_id', $variant->id)->count());
    }

    private function normalized(string $name): string
    {
        return strtolower(preg_replace('/[^a-z0-9]/i', '', $name));
    }
}

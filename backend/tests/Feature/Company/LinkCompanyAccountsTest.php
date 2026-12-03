<?php

namespace Tests\Feature\Company;

use Exchange\Application\Company\SuggestLinks;
use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SspCompany;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * AC20: linking stores who and when; suggestions only suggest; buyer and seller cannot touch links.
 */
class LinkCompanyAccountsTest extends TestCase
{
    use DatabaseTruncation;

    private SspCompany $supply;

    private DspCompany $demand;

    protected function setUp(): void
    {
        parent::setUp();
        $this->supply = SspCompany::factory()->create(['name' => 'Pixelwave Publishing']);
        $this->demand = DspCompany::factory()->create(['name' => 'Pixel Wave Publishing']);
        $this->giveOwnCompany('ssp_companies', $this->supply->id, 'Pixelwave Publishing');
        $this->giveOwnCompany('dsp_companies', $this->demand->id, 'Pixel Wave Publishing');
    }

    public function test_linking_stores_the_author_and_the_date_and_merges_the_company(): void
    {
        $response = $this->postJson('/api/v1/companies/links', [
            'supplyAccountId' => $this->supply->id,
            'demandAccountId' => $this->demand->id,
        ], ['X-Persona' => 'exchange']);

        $response->assertCreated()
            ->assertJsonPath('supplyAccountId', $this->supply->id)
            ->assertJsonPath('demandAccountId', $this->demand->id)
            ->assertJsonPath('linkedBy', 'Exchange');
        $row = DB::table('company_links')->first();
        $this->assertSame('Exchange', $row->linked_by);
        $this->assertNotNull($row->linked_at);
        $this->assertSame($row->company_id, DB::table('ssp_companies')->value('company_id'));
        $this->assertSame($row->company_id, DB::table('dsp_companies')->value('company_id'));
        $this->assertSame(1, DB::table('companies')->count(), 'the demand account\'s former company is gone');
        $this->getJson('/api/v1/companies/links', ['X-Persona' => 'exchange'])->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_an_account_that_is_already_linked_gives_422(): void
    {
        $other = DspCompany::factory()->create(['name' => 'Someone Else']);
        $this->postJson('/api/v1/companies/links', ['supplyAccountId' => $this->supply->id, 'demandAccountId' => $this->demand->id], ['X-Persona' => 'exchange'])->assertCreated();

        $this->postJson('/api/v1/companies/links', ['supplyAccountId' => $this->supply->id, 'demandAccountId' => $other->id], ['X-Persona' => 'exchange'])->assertUnprocessable();
        $this->assertSame(1, DB::table('company_links')->count());
    }

    public function test_unknown_or_missing_account_ids_give_422(): void
    {
        $this->postJson('/api/v1/companies/links', ['supplyAccountId' => 999999, 'demandAccountId' => $this->demand->id], ['X-Persona' => 'exchange'])->assertUnprocessable();
        $this->postJson('/api/v1/companies/links', ['supplyAccountId' => $this->supply->id], ['X-Persona' => 'exchange'])->assertUnprocessable();
        $this->assertSame(0, DB::table('company_links')->count());
    }

    public function test_buyer_and_seller_get_403_and_nothing_is_stored(): void
    {
        foreach ([['X-Persona' => 'buyer', 'X-Company-Id' => (string) $this->demand->id], ['X-Persona' => 'seller', 'X-Company-Id' => (string) $this->supply->id]] as $headers) {
            $this->postJson('/api/v1/companies/links', ['supplyAccountId' => $this->supply->id, 'demandAccountId' => $this->demand->id], $headers)->assertForbidden();
            $this->getJson('/api/v1/companies/links', $headers)->assertForbidden();
            $this->getJson('/api/v1/companies/link-suggestions', $headers)->assertForbidden();
        }
        $this->assertSame(0, DB::table('company_links')->count());
    }

    public function test_without_an_actor_the_answer_is_401(): void
    {
        $this->getJson('/api/v1/companies/links')->assertUnauthorized();
    }

    public function test_suggestions_find_the_spelling_variant_best_first_and_skip_linked_accounts(): void
    {
        SspCompany::factory()->create(['name' => 'Totally Different']);
        $near = DspCompany::factory()->create(['name' => 'Pixelwave Publishings']);

        $data = $this->getJson('/api/v1/companies/link-suggestions', ['X-Persona' => 'exchange'])->assertOk()->json('data');

        $this->assertSame([$this->demand->id, $near->id], array_column($data, 'demandAccountId'));
        $this->assertEquals(1.0, $data[0]['score']);
        $this->assertGreaterThanOrEqual(SuggestLinks::MIN_SCORE, $data[1]['score']);
        $this->assertSame(0, DB::table('company_links')->count(), 'suggestions are not stored');

        $this->postJson('/api/v1/companies/links', ['supplyAccountId' => $this->supply->id, 'demandAccountId' => $this->demand->id], ['X-Persona' => 'exchange'])->assertCreated();
        $this->assertSame([], $this->getJson('/api/v1/companies/link-suggestions', ['X-Persona' => 'exchange'])->json('data'));
    }

    private function giveOwnCompany(string $accounts, int $id, string $name): void
    {
        $company = DB::table('companies')->insertGetId(['name' => $name, 'created_at' => now(), 'updated_at' => now()]);
        DB::table($accounts)->where('id', $id)->update(['company_id' => $company]);
    }
}

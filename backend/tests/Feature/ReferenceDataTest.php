<?php

namespace Tests\Feature;

use App\Models\DspCompany;
use App\Models\SspCompany;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Tests\TestCase;

/**
 * Endpoints used by the report filters (selects).
 */
class ReferenceDataTest extends TestCase
{
    use DatabaseTruncation;

    public function test_ssp_companies_are_returned_with_full_name(): void
    {
        SspCompany::factory()->create(['name' => 'BlueOrbit Media']);

        $this->getJson(route('ssp.companies'))
            ->assertOk()
            ->assertJsonPath('data.0.name', 'BlueOrbit Media')
            ->assertJsonPath('data.0.fullName', 'BlueOrbit Media');
    }

    public function test_dsp_companies_are_returned_with_full_name(): void
    {
        DspCompany::factory()->create(['name' => 'Apex Demand']);

        $this->getJson(route('dsp.companies'))
            ->assertOk()
            ->assertJsonPath('data.0.fullName', 'Apex Demand');
    }

    public function test_users_are_returned_with_roles_and_assigned_companies(): void
    {
        $manager = User::factory()->accountManager()->create();
        SspCompany::factory()->create(['account_manager_id' => $manager->id]);
        DspCompany::factory()->create(['manager_id' => $manager->id]);

        $this->getJson(route('users.list.users'))
            ->assertOk()
            ->assertJsonPath('data.0.roles', [['name' => 'manager-account']])
            ->assertJsonCount(1, 'data.0.account_list_ssp')
            ->assertJsonCount(0, 'data.0.account_list_dsp')
            ->assertJsonCount(0, 'data.0.bizdev_list_ssp')
            ->assertJsonCount(1, 'data.0.bizdev_list_dsp');
    }

    public function test_company_statuses_and_potentials_are_returned(): void
    {
        $this->getJson(route('finance.allcompanies.listStatuses'))
            ->assertOk()
            ->assertExactJson(['active', 'passive', 'lost', 'unactivated']);

        $this->getJson(route('finance.allcompanies.listPotential'))
            ->assertOk()
            ->assertExactJson(['low', 'medium', 'high']);
    }

    public function test_integration_types_are_returned(): void
    {
        $this->getJson(route('ssp.integrationTypes'))
            ->assertOk()
            ->assertJsonCount(6)
            ->assertJsonPath('0.code', 'rtb');

        $this->getJson(route('dsp.integrationTypes'))
            ->assertOk()
            ->assertJsonCount(3);
    }

    public function test_countries_and_country_groups_are_returned(): void
    {
        $this->getJson(route('countries'))
            ->assertOk()
            ->assertJsonPath('UKR', 'Ukraine');

        $this->getJson(route('countries.groups'))
            ->assertOk()
            ->assertJsonPath('0.name', 'TIER 1');
    }
}

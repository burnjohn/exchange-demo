<?php

namespace Tests\Feature\Company;

use Exchange\Application\Company\CompanyAccessDenied;
use Exchange\Application\Company\RenameCompany;
use Exchange\Domain\Access\Actor;
use Exchange\Infrastructure\ClickHouse\ClickHouseSchemaService;
use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SettingsDsp;
use Exchange\Infrastructure\Persistence\Models\SettingsSsp;
use Exchange\Infrastructure\Persistence\Models\SspCompany;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;
use Tests\Concerns\InteractsWithClickHouse;
use Tests\TestCase;

/**
 * AC19 (CMP-01): a rename changes the label only. Every report returns the same numbers; the label in the
 * id-keyed dictionary is the one thing that moves.
 */
class RenameTest extends TestCase
{
    use DatabaseTruncation;
    use InteractsWithClickHouse;

    public function test_a_rename_changes_the_label_and_no_report_number(): void
    {
        $this->setUpClickHouse();
        $supply = SspCompany::factory()->create(['name' => 'Sky Supply']);
        $demand = DspCompany::factory()->create(['name' => 'Apex Demand']);
        $company = DB::table('companies')->insertGetId(['name' => 'Sky Apex', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('ssp_companies')->where('id', $supply->id)->update(['company_id' => $company]);
        DB::table('dsp_companies')->where('id', $demand->id)->update(['company_id' => $company]);
        $ssp = SettingsSsp::factory()->forCompany($supply)->create();
        $dsp = SettingsDsp::factory()->forCompany($demand)->revenueShare(10)->create();
        $this->insertStatistics([['YMD' => '2026-01-15', 'sspId' => $ssp->id, 'dspId' => $dsp->id, 'dspSpend' => 100, 'sspSpend' => 70]]);

        $payload = [
            'dateFrom' => '2026-01-01', 'dateTo' => '2026-01-31', 'dimensions' => ['dateMonth', 'dspCompanyName'],
            'metrics' => ['sspSpend', 'dspSpend', 'profit', 'netProfit'],
        ];
        $before = $this->postJson('/api/v1/reports/financial-overview', $payload, ['X-Persona' => 'exchange'])->assertOk()->json();

        $this->app->make(RenameCompany::class)->handle(Actor::exchange(), $company, 'Sky Apex Holdings');
        $this->app->make(ClickHouseSchemaService::class)->reloadDictionaries();

        $after = $this->postJson('/api/v1/reports/financial-overview', $payload, ['X-Persona' => 'exchange'])->assertOk()->json();
        $this->assertSame($before, $after);
        $this->assertSame('Sky Apex Holdings', DB::table('companies')->where('id', $company)->value('name'));
        $this->assertSame(1, DB::table('companies')->count());
        $this->assertSame($company, (int) DB::table('ssp_companies')->value('company_id'));
        $this->assertSame($company, (int) DB::table('dsp_companies')->value('company_id'));
    }

    public function test_only_the_exchange_renames(): void
    {
        $this->expectException(CompanyAccessDenied::class);

        $this->app->make(RenameCompany::class)->handle(Actor::buyer(1, 'Apex'), 1, 'X');
    }
}

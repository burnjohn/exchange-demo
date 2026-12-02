<?php

namespace Tests\Feature\Access\Concerns;

use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SettingsDsp;
use Exchange\Infrastructure\Persistence\Models\SettingsSsp;
use Exchange\Infrastructure\Persistence\Models\SspCompany;

/**
 * Two buyers and two sellers with one month of trading each:
 * Apex (buyer) <-> Sky (seller) 100 / 70, Beta (buyer) <-> Moon (seller) 200 / 150.
 */
trait SeedsMarket
{
    protected DspCompany $apex;

    protected DspCompany $beta;

    protected SspCompany $sky;

    protected SspCompany $moon;

    protected function seedMarket(): void
    {
        $this->apex = DspCompany::factory()->create(['name' => 'Apex Demand']);
        $this->beta = DspCompany::factory()->create(['name' => 'Beta Demand']);
        $this->sky = SspCompany::factory()->create(['name' => 'Sky Supply']);
        $this->moon = SspCompany::factory()->create(['name' => 'Moon Supply']);

        $apexEndpoint = SettingsDsp::factory()->forCompany($this->apex)->revenueShare(10)->create();
        $betaEndpoint = SettingsDsp::factory()->forCompany($this->beta)->revenueShare(10)->create();
        $skyEndpoint = SettingsSsp::factory()->forCompany($this->sky)->create();
        $moonEndpoint = SettingsSsp::factory()->forCompany($this->moon)->create();

        $this->insertStatistics([
            ['YMD' => '2026-01-15', 'sspId' => $skyEndpoint->id, 'dspId' => $apexEndpoint->id, 'dspSpend' => 100, 'sspSpend' => 70],
            ['YMD' => '2026-01-20', 'sspId' => $moonEndpoint->id, 'dspId' => $betaEndpoint->id, 'dspSpend' => 200, 'sspSpend' => 150],
        ]);
    }

    /**
     * @return array<string, string>
     */
    protected function asExchange(): array
    {
        return ['X-Persona' => 'exchange'];
    }

    /**
     * @return array<string, string>
     */
    protected function asBuyer(DspCompany $company): array
    {
        return ['X-Persona' => 'buyer', 'X-Company-Id' => (string) $company->id];
    }

    /**
     * @return array<string, string>
     */
    protected function asSeller(SspCompany $company): array
    {
        return ['X-Persona' => 'seller', 'X-Company-Id' => (string) $company->id];
    }

    /**
     * @param  array<string, mixed>  $override
     * @return array<string, mixed>
     */
    protected function overviewPayload(array $override = []): array
    {
        return [
            'dateFrom' => '2026-01-01',
            'dateTo' => '2026-01-31',
            'dimensions' => ['dateMonth', 'dspCompanyName'],
            'metrics' => ['dspSpend'],
            ...$override,
        ];
    }
}

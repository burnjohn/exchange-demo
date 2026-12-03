<?php

namespace Tests\Unit\Domain\Access;

use Exchange\Domain\Access\AccessPolicy;
use Exchange\Domain\Access\Actor;
use Exchange\Domain\Access\Persona;
use Exchange\Domain\Reporting\InvalidReportRequest;
use Exchange\Domain\Reporting\MetricRegistry;
use Exchange\Domain\Reporting\ReportCatalog;
use Exchange\Domain\Reporting\ReportFilter;
use Exchange\Domain\Reporting\ReportRequest;
use Exchange\Domain\Reporting\UnknownReport;
use PHPUnit\Framework\TestCase;

class AccessPolicyTest extends TestCase
{
    private AccessPolicy $policy;

    private ReportCatalog $catalog;

    protected function setUp(): void
    {
        $this->policy = new AccessPolicy(new MetricRegistry);
        $this->catalog = new ReportCatalog;
    }

    public function test_the_exchange_request_is_not_scoped(): void
    {
        $request = new ReportRequest('2026-01-01', '2026-01-31', ['dateMonth'], ['profit']);

        $scoped = $this->policy->authorize(Actor::exchange(), $this->catalog->get('financial-overview'), $request);

        $this->assertNull($scoped->scope);
    }

    public function test_a_buyer_request_is_scoped_to_their_company_and_loses_company_filters(): void
    {
        $request = new ReportRequest('2026-01-01', '2026-01-31', ['dateMonth'], ['dspSpend'], [
            new ReportFilter('dspCompanyName', '=', 'Other'),
            new ReportFilter('dspCompanyCountry', '=', 'USA'),
        ]);

        $scoped = $this->policy->authorize(Actor::buyer(7, 'Apex'), $this->catalog->get('financial-overview'), $request);

        $this->assertSame(Persona::Buyer, $scoped->scope?->side);
        $this->assertSame(7, $scoped->scope->companyId);
        $this->assertSame(['dspCompanyCountry'], array_map(fn (ReportFilter $f): string => $f->name, $scoped->filters));
    }

    public function test_a_seller_may_not_see_the_buyer_side(): void
    {
        $request = new ReportRequest('2026-01-01', '2026-01-31', ['dateMonth'], ['dspSpend']);

        $this->expectException(InvalidReportRequest::class);

        $this->policy->authorize(Actor::seller(3, 'Sky'), $this->catalog->get('financial-overview'), $request);
    }

    public function test_an_exchange_only_report_does_not_exist_for_a_buyer(): void
    {
        $this->expectException(UnknownReport::class);

        $this->policy->authorize(Actor::buyer(7, 'Apex'), $this->catalog->get('arpc'), new ReportRequest('2026-01-01', '2026-01-31', [], []));
    }

    public function test_strip_keeps_only_keys_of_requested_names_for_a_buyer(): void
    {
        $request = new ReportRequest('2026-01-01', '2026-01-31', ['dateMonth', 'dspCompanyName'], ['dspSpend']);
        $page = ['data' => [[
            'dspCompanyName' => 'Apex', '2026-01__dspSpend' => 100, '2026-01__profit' => 30, 'profitTotal' => 30,
            'dspSpendTotal' => 100, 'marginAverage' => 30.0, 'shareAverage' => 100.0, 'netProfitTotal' => 20,
        ]]];

        $stripped = $this->policy->strip(Actor::buyer(7, 'Apex'), $request, $page);

        $this->assertSame(['dspCompanyName', '2026-01__dspSpend', 'dspSpendTotal'], array_keys($stripped['data'][0]));
    }

    public function test_strip_leaves_the_exchange_page_untouched(): void
    {
        $page = ['data' => [['profitTotal' => 30]]];

        $this->assertSame($page, $this->policy->strip(Actor::exchange(), new ReportRequest('a', 'b', [], []), $page));
    }
}

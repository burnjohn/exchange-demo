<?php

namespace Tests\Unit\Domain\Reporting;

use Exchange\Domain\Access\Persona;
use Exchange\Domain\Reporting\ReportCatalog;
use Exchange\Domain\Reporting\ReportDefinition;
use Exchange\Domain\Reporting\ReportFilter;
use Exchange\Domain\Reporting\ReportRequest;
use Exchange\Domain\Reporting\UnknownReport;
use PHPUnit\Framework\TestCase;

/**
 * AC9: a dimension, metric or filter outside the report's definition is a violation (HTTP 422 at the edge).
 */
class ReportDefinitionTest extends TestCase
{
    private ReportCatalog $catalog;

    protected function setUp(): void
    {
        $this->catalog = new ReportCatalog;
    }

    public function test_the_catalog_has_the_named_reports(): void
    {
        $names = array_map(fn (ReportDefinition $r): string => $r->name, $this->catalog->all());

        $this->assertSame(['financial-overview', 'profit-by', 'arpc', 'platform-statistics', 'by-company', 'endpoint-performance'], $names);
    }

    public function test_an_unknown_report_is_refused(): void
    {
        $this->expectException(UnknownReport::class);

        $this->catalog->get('by-everything');
    }

    public function test_a_request_inside_the_definition_has_no_violations(): void
    {
        $request = $this->request(['dateMonth', 'dspCompanyName'], ['dspSpend', 'profit'], [new ReportFilter('profit', '>', 0)]);

        $this->assertSame([], $this->catalog->get('financial-overview')->violations($request));
    }

    public function test_unknown_dimension_metric_filter_and_date_group_are_violations(): void
    {
        $request = new ReportRequest(
            '2026-01-01', '2026-01-31', ['dateMonth', 'dictGet(1)'], ['dspSpend', 'nope'],
            [new ReportFilter('sspId', '=', 1)], dateGroup: 'decade',
        );

        $errors = $this->catalog->get('financial-overview')->violations($request);

        $this->assertSame(['dimensions.1', 'metrics.1', 'filters.0.name', 'dateGroup'], array_keys($errors));
    }

    public function test_a_metric_of_another_report_is_a_violation(): void
    {
        $errors = $this->catalog->get('financial-overview')->violations($this->request(['dateMonth'], ['uniqueCompaniesCount']));

        $this->assertArrayHasKey('metrics.0', $errors);
    }

    public function test_profit_by_is_for_the_exchange_and_forces_history(): void
    {
        $profitBy = $this->catalog->get('profit-by');

        $this->assertSame('history', $profitBy->forcedDateGroup);
        $this->assertTrue($profitBy->allowsPersona(Persona::Exchange));
        $this->assertFalse($profitBy->allowsPersona(Persona::Buyer));
        $this->assertFalse($profitBy->allowsPersona(Persona::Seller));
    }

    public function test_the_order_field_may_be_a_derived_key_of_an_allowed_metric(): void
    {
        $request = new ReportRequest('2026-01-01', '2026-01-31', ['dateMonth'], ['profit'], orderField: 'profitTotal');

        $this->assertSame([], $this->catalog->get('financial-overview')->violations($request));
    }

    public function test_base_name_strips_period_prefix_and_derived_suffixes(): void
    {
        $this->assertSame('profit', ReportDefinition::baseName('2026-01__profit_percent'));
        $this->assertSame('dspSpend', ReportDefinition::baseName('dspSpendTotal'));
        $this->assertSame('margin', ReportDefinition::baseName('marginAverage'));
        $this->assertSame('dateMonth', ReportDefinition::baseName('dateMonth'));
    }

    /**
     * @param  list<string>  $dimensions
     * @param  list<string>  $metrics
     * @param  list<ReportFilter>  $filters
     */
    private function request(array $dimensions, array $metrics, array $filters = []): ReportRequest
    {
        return new ReportRequest('2026-01-01', '2026-01-31', $dimensions, $metrics, $filters);
    }
}

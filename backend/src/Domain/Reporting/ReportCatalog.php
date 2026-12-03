<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

use Exchange\Domain\Access\Persona;
use Exchange\Domain\Reporting\Reports\Arpc;
use Exchange\Domain\Reporting\Reports\ByCompany;
use Exchange\Domain\Reporting\Reports\EndpointPerformance;
use Exchange\Domain\Reporting\Reports\FinancialOverview;
use Exchange\Domain\Reporting\Reports\PlatformStatistics;
use Exchange\Domain\Reporting\Reports\ProfitBy;

/** The named reports. A report that is not here does not exist (404). */
final class ReportCatalog
{
    /** @var array<string, ReportDefinition> */
    private array $reports;

    public function __construct()
    {
        $this->reports = [];
        foreach ([FinancialOverview::definition(), ProfitBy::definition(), Arpc::definition(), PlatformStatistics::definition(), ByCompany::definition(), EndpointPerformance::definition()] as $definition) {
            $this->reports[$definition->name] = $definition;
        }
    }

    public function get(string $name): ReportDefinition
    {
        return $this->reports[$name] ?? throw UnknownReport::named($name);
    }

    /**
     * @return list<ReportDefinition>
     */
    public function all(): array
    {
        return array_values($this->reports);
    }

    /**
     * @return list<string>
     */
    public function namesFor(Persona $persona): array
    {
        return array_values(array_map(
            fn (ReportDefinition $r): string => $r->name,
            array_filter($this->reports, fn (ReportDefinition $r): bool => $r->allowsPersona($persona)),
        ));
    }
}

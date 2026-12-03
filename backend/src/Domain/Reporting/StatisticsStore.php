<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

/**
 * Port: runs a validated, already scoped report request against the statistics and returns the page body
 * (Laravel paginator envelope, the legacy shape pinned by the golden snapshots).
 */
interface StatisticsStore
{
    /**
     * A pivoted report may carry more keys than were requested (the weighted totals need every base metric);
     * the caller strips what the persona may not see.
     *
     * @return array<string, mixed>
     */
    public function run(ReportDefinition $report, ReportRequest $request): array;
}

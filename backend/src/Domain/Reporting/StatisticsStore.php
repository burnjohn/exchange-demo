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
     * @param  bool  $complete  true when the store must compute the sums the weighted totals need even if the
     *                          request did not ask for them (the caller strips what the persona may not see)
     * @return array<string, mixed>
     */
    public function run(ReportDefinition $report, ReportRequest $request, bool $complete = false): array;
}

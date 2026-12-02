<?php

declare(strict_types=1);

namespace Exchange\Application\Reporting;

use Exchange\Domain\Access\AccessPolicy;
use Exchange\Domain\Access\Actor;
use Exchange\Domain\Reporting\InvalidReportRequest;
use Exchange\Domain\Reporting\ReportCatalog;
use Exchange\Domain\Reporting\ReportRequest;
use Exchange\Domain\Reporting\StatisticsStore;
use Exchange\Domain\Reporting\UnknownReport;

/**
 * One named report for one actor: allow-list check, access policy, query, strip. The same path serves the
 * screen and the export, so they cannot disagree.
 */
final class RunReport
{
    public function __construct(
        private readonly ReportCatalog $catalog,
        private readonly AccessPolicy $policy,
        private readonly StatisticsStore $store,
    ) {}

    /**
     * @throws UnknownReport
     * @throws InvalidReportRequest
     */
    public function handle(Actor $actor, string $reportName, ReportRequest $request): ReportResult
    {
        $report = $this->catalog->get($reportName);
        if (! $report->allowsPersona($actor->persona)) {
            throw UnknownReport::named($reportName);
        }

        $errors = $report->violations($request);
        if ($errors !== []) {
            throw new InvalidReportRequest($errors);
        }

        $scoped = $this->policy->authorize($actor, $report, $request);
        if ($report->forcedDateGroup !== null) {
            $scoped = $scoped->withDateGroup($report->forcedDateGroup);
        }

        $page = $this->store->run($report, $scoped);

        return new ReportResult($report, $scoped, $this->policy->strip($actor, $scoped, $page));
    }
}

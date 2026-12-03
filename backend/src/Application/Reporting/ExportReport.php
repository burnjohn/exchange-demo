<?php

declare(strict_types=1);

namespace Exchange\Application\Reporting;

use Exchange\Domain\Access\Actor;
use Exchange\Domain\Reporting\ReportRequest;

/** The export is the same request run through the same use case: same rows, same columns, same access. */
final class ExportReport
{
    public function __construct(
        private readonly RunReport $runReport,
        private readonly ReportExporter $exporter,
    ) {}

    public function handle(Actor $actor, string $reportName, ReportRequest $request, string $format): ExportFile
    {
        return $this->exporter->export($this->runReport->handle($actor, $reportName, $request), $format);
    }
}

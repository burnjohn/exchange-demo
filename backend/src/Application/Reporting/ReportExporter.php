<?php

declare(strict_types=1);

namespace Exchange\Application\Reporting;

/** Port: writes a report result as a file. */
interface ReportExporter
{
    public function export(ReportResult $result, string $format): ExportFile;
}

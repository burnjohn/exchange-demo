<?php

declare(strict_types=1);

namespace Exchange\Application\Reporting;

use Exchange\Domain\Reporting\ReportDefinition;
use Exchange\Domain\Reporting\ReportRequest;

final readonly class ReportResult
{
    /**
     * @param  array<string, mixed>  $page  paginator envelope, already stripped for the actor
     */
    public function __construct(
        public ReportDefinition $report,
        public ReportRequest $request,
        public array $page,
    ) {}
}

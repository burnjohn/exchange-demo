<?php

declare(strict_types=1);

namespace Exchange\Application\Reporting;

final readonly class ExportFile
{
    public function __construct(
        public string $content,
        public string $filename,
        public string $contentType,
    ) {}
}

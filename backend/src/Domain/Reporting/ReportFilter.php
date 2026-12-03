<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

final readonly class ReportFilter
{
    public const array OPERATORS = ['=', '!=', '<', '<=', '>', '>=', 'LIKE', 'IN', 'NOT IN'];

    public function __construct(
        public string $name,
        public string $operator,
        public mixed $value,
    ) {}
}

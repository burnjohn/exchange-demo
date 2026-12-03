<?php

declare(strict_types=1);

namespace Exchange\Domain\Company;

use DateTimeImmutable;

/** A confirmed link: these two accounts are one company. Who confirmed it and when are part of the fact. */
final readonly class CompanyLink
{
    public function __construct(
        public int $companyId,
        public int $supplyAccountId,
        public int $demandAccountId,
        public string $linkedBy,
        public DateTimeImmutable $linkedAt,
    ) {}
}

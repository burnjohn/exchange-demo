<?php

declare(strict_types=1);

namespace Exchange\Domain\Company;

/** The seller side of a company: where it sells traffic to the exchange. The name is a label. */
final readonly class SupplyAccount
{
    public function __construct(
        public int $id,
        public string $name,
        public ?int $companyId,
    ) {}
}

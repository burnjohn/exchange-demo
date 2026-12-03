<?php

declare(strict_types=1);

namespace Exchange\Domain\Company;

/** The buyer side of a company: where it buys traffic from the exchange. The name is a label. */
final readonly class DemandAccount
{
    public function __construct(
        public int $id,
        public string $name,
        public ?int $companyId,
    ) {}
}

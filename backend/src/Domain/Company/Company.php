<?php

declare(strict_types=1);

namespace Exchange\Domain\Company;

/**
 * An entity with an id and a label. It has a supply account, a demand account or both; the sides are
 * attributes of the accounts, not of the company. Renaming changes the label only.
 */
final readonly class Company
{
    public function __construct(
        public int $id,
        public string $name,
        public ?SupplyAccount $supply,
        public ?DemandAccount $demand,
    ) {}
}

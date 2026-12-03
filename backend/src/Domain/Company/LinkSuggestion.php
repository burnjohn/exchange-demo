<?php

declare(strict_types=1);

namespace Exchange\Domain\Company;

/** A pair of accounts whose names look alike. Not stored: a person confirms it through LinkCompanyAccounts. */
final readonly class LinkSuggestion
{
    public function __construct(
        public int $supplyAccountId,
        public string $supplyName,
        public int $demandAccountId,
        public string $demandName,
        public float $score,
    ) {}
}

<?php

declare(strict_types=1);

namespace Exchange\Domain\Company;

use RuntimeException;

final class AccountAlreadyLinked extends RuntimeException
{
    public static function for(string $side, int $accountId): self
    {
        return new self("The {$side} account {$accountId} already belongs to a linked company.");
    }
}

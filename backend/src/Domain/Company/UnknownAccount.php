<?php

declare(strict_types=1);

namespace Exchange\Domain\Company;

use RuntimeException;

final class UnknownAccount extends RuntimeException
{
    public static function supply(int $id): self
    {
        return new self("There is no supply account {$id}.");
    }

    public static function demand(int $id): self
    {
        return new self("There is no demand account {$id}.");
    }

    public static function company(int $id): self
    {
        return new self("There is no company {$id}.");
    }
}

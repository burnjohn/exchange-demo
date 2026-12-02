<?php

declare(strict_types=1);

namespace Exchange\Domain\Access;

/**
 * Who is asking. Buyer and seller always carry the id of their own company; the exchange has none.
 */
final readonly class Actor
{
    private function __construct(
        public Persona $persona,
        public ?int $companyId,
        public string $label,
    ) {}

    public static function exchange(): self
    {
        return new self(Persona::Exchange, null, 'Exchange');
    }

    public static function buyer(int $companyId, string $companyName): self
    {
        return new self(Persona::Buyer, $companyId, $companyName);
    }

    public static function seller(int $companyId, string $companyName): self
    {
        return new self(Persona::Seller, $companyId, $companyName);
    }

    public function isExchange(): bool
    {
        return $this->persona === Persona::Exchange;
    }
}

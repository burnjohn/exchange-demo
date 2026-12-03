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
        /** @var list<Persona> the sides the actor's company trades on (empty for the exchange or when unknown) */
        public array $sides = [],
    ) {}

    public static function exchange(): self
    {
        return new self(Persona::Exchange, null, 'Exchange');
    }

    /**
     * @param  list<Persona>  $sides  the sides the company trades on; empty = only the side the actor acts as
     */
    public static function buyer(int $companyId, string $companyName, array $sides = []): self
    {
        return new self(Persona::Buyer, $companyId, $companyName, $sides);
    }

    /**
     * @param  list<Persona>  $sides
     */
    public static function seller(int $companyId, string $companyName, array $sides = []): self
    {
        return new self(Persona::Seller, $companyId, $companyName, $sides);
    }

    /** A buyer or seller whose company buys and sells: it may read its own sold minus bought. */
    public function tradesOnBothSides(): bool
    {
        return ! $this->isExchange() && in_array(Persona::Buyer, $this->sides, true) && in_array(Persona::Seller, $this->sides, true);
    }

    public function isExchange(): bool
    {
        return $this->persona === Persona::Exchange;
    }
}

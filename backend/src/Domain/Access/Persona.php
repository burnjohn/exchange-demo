<?php

declare(strict_types=1);

namespace Exchange\Domain\Access;

enum Persona: string
{
    case Exchange = 'exchange';
    case Buyer = 'buyer';
    case Seller = 'seller';
}

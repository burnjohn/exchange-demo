<?php

declare(strict_types=1);

namespace Exchange\Domain\Shared;

/**
 * Hard-coded pass-through endpoints of the exchange. Their meaning is unknown and they are a business rule:
 * they are carried over from the legacy models unchanged and must not be extended without a decision.
 *
 * - For a DSP in {@see self::DSP}, unless the SSP is in {@see self::SSP}, the buyer side is the SSP spend.
 * - For an SSP in {@see self::SSP} the seller side is the DSP spend.
 */
final class PassThroughIds
{
    /** @var list<int> */
    public const array DSP = [7504, 8562, 8563, 1891];

    /** @var list<int> */
    public const array SSP = [2598, 8299, 8300];
}

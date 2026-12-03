<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

/**
 * Who may see a metric. Margin stays inside the exchange: the other side's prices never reach a buyer or a seller.
 */
enum MetricVisibility: string
{
    case Everyone = 'everyone';
    /** The buyer's own spend: the buyer and the exchange. */
    case BuyerSide = 'buyer-side';
    /** The seller's own payout: the seller and the exchange. */
    case SellerSide = 'seller-side';
    /** The exchange, and a buyer or seller whose own company trades on both sides (its own sold minus bought). */
    case ExchangeOrBothSides = 'exchange-or-both-sides';
    /** Profit, margin, share, SWYM and anything that reveals them: the exchange only. */
    case ExchangeOnly = 'exchange-only';
}

<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

/**
 * A base measure: an additive quantity that every metric formula is written over.
 * A measure is aggregated over the rows of a group; how it is spelled for a concrete table
 * (plain SUM, or sumMerge over aggregate states) is the concern of the infrastructure.
 */
enum Measure: string
{
    /** Buyer-side spend after the pass-through rule. */
    case dspSpend = 'dspSpend';
    /** Seller-side spend after the pass-through rule; unpaid inventory counts as zero. */
    case sspSpend = 'sspSpend';
    /** Σ over rows of (buyer side − seller side). Kept separate from the difference of two sums on purpose. */
    case grossProfit = 'grossProfit';
    /** Impressions of paid inventory. */
    case impressions = 'impressions';
    /** All impressions, including unpaid inventory; the base of the viewability metrics. */
    case impressionsGross = 'impressionsGross';
    case clicks = 'clicks';
    case bids = 'bids';
    /** Bids that won the auction: a count, summed. Not on the rollups (no bids there either). */
    case wins = 'wins';
    case conversions = 'conversions';
    case backfills = 'backfills';
    case requests = 'requests';
    case views = 'views';
    case viewsMeasurable = 'viewsMeasurable';
    /** Σ over rows of buyer side × (1 − revenue share) − seller side. */
    case netRevenue = 'netRevenue';
    /** SWYM margin of the deals that exist in the SWYM dictionary, taken off the buyer spend. */
    case swymDeduction = 'swymDeduction';
    /** Buyer spend of SWYM deals. */
    case swymSpend = 'swymSpend';
    /** Σ buyer spend × SWYM margin over SWYM deals (the numerator of the weighted revshare). */
    case swymWeightedMargin = 'swymWeightedMargin';
    /** Σ buyer spend minus the SWYM margin (15 % when the deal is unknown). */
    case swymMediaCost = 'swymMediaCost';
    /** Distinct buyer companies. */
    case uniqueCompanies = 'uniqueCompanies';
}

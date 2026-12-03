<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

/**
 * How the Total row of a report is built for a metric ("Totals are weighted").
 */
enum MetricTotal: string
{
    /** The total is the sum of the rows. */
    case SumOfRows = 'sum-of-rows';
    /** The total is the formula applied to the sums of the measures, never an average of row percentages. */
    case FromSums = 'from-sums';
    /** Distinct counts do not add up across rows; the total is counted over the whole selection. */
    case Distinct = 'distinct';
}

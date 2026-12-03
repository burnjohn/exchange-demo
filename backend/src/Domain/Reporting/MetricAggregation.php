<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

enum MetricAggregation: string
{
    /** A sum of a measure, possibly rounded. */
    case Sum = 'sum';
    /** A ratio of two sums. */
    case Ratio = 'ratio';
    case DistinctCount = 'distinct-count';
}

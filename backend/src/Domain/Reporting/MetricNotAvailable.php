<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

use DomainException;

/**
 * No statistics table can give the requested metric for this request. The presentation layer maps it to HTTP 422.
 */
final class MetricNotAvailable extends DomainException
{
    public static function forMetric(string $metric, ?StatisticsTable $table = null): self
    {
        return new self($table === null
            ? "The metric '{$metric}' is not available."
            : "The metric '{$metric}' is not available on the table '{$table->value}'.");
    }
}

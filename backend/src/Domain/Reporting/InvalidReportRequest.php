<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

/**
 * The request names something outside the report's definition, or something the persona may not see (HTTP 422).
 */
final class InvalidReportRequest extends \DomainException
{
    /**
     * @param  array<string, list<string>>  $errors  request field path => messages
     */
    public function __construct(public readonly array $errors)
    {
        parent::__construct('The report request is not valid.');
    }
}

<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting;

/**
 * One report request as the client asked for it. Names only; nothing here is an expression.
 */
final readonly class ReportRequest
{
    /**
     * @param  list<string>  $dimensions
     * @param  list<string>  $metrics
     * @param  list<ReportFilter>  $filters
     */
    public function __construct(
        public string $dateFrom,
        public string $dateTo,
        public array $dimensions,
        public array $metrics,
        public array $filters = [],
        public ?string $dateFromComparison = null,
        public ?string $dateToComparison = null,
        public bool $comparison = false,
        public ?string $dateGroup = null,
        public ?string $orderField = null,
        public ?string $orderDirection = null,
        public int $page = 1,
        public int $perPage = 300_000,
        public int $cacheMinutes = 0,
        public ?ReportScope $scope = null,
    ) {}

    public function withScope(?ReportScope $scope): self
    {
        return new self(
            $this->dateFrom, $this->dateTo, $this->dimensions, $this->metrics, $this->filters,
            $this->dateFromComparison, $this->dateToComparison, $this->comparison, $this->dateGroup,
            $this->orderField, $this->orderDirection, $this->page, $this->perPage, $this->cacheMinutes, $scope,
        );
    }

    public function withDateGroup(?string $dateGroup): self
    {
        return new self(
            $this->dateFrom, $this->dateTo, $this->dimensions, $this->metrics, $this->filters,
            $this->dateFromComparison, $this->dateToComparison, $this->comparison, $dateGroup,
            $this->orderField, $this->orderDirection, $this->page, $this->perPage, $this->cacheMinutes, $this->scope,
        );
    }
}

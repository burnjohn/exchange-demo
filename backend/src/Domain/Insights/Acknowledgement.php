<?php

declare(strict_types=1);

namespace Exchange\Domain\Insights;

use DateTimeImmutable;

/** A person looked at an anomaly and said why it happened. One per company, day and metric. */
final readonly class Acknowledgement
{
    public function __construct(
        public int $companyId,
        public string $day,
        public string $metric,
        public string $note,
        public string $acknowledgedBy,
        public DateTimeImmutable $acknowledgedAt,
    ) {}

    /**
     * @return array{companyId: int, day: string, metric: string, note: string, acknowledgedBy: string, acknowledgedAt: string}
     */
    public function toArray(): array
    {
        return [
            'companyId' => $this->companyId,
            'day' => $this->day,
            'metric' => $this->metric,
            'note' => $this->note,
            'acknowledgedBy' => $this->acknowledgedBy,
            'acknowledgedAt' => $this->acknowledgedAt->format(DATE_ATOM),
        ];
    }
}

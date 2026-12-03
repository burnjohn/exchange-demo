<?php

declare(strict_types=1);

namespace Exchange\Domain\Reporting\Reports;

/**
 * One sum of the statistics on one side of one account: what a seller was paid or a buyer spent, with the profit
 * of the same deals. The optional parts say how finely it was grouped (period, endpoint, other side's account).
 */
final readonly class SideFact
{
    public const string SELLER = 'seller';

    public const string BUYER = 'buyer';

    public function __construct(
        public string $side,
        public int $accountId,
        public float $spend,
        public float $profit,
        public float $netProfit,
        public ?string $period = null,
        public ?int $endpointId = null,
        public ?string $endpointRegion = null,
        public ?string $endpointProtocol = null,
        public ?int $counterpartAccountId = null,
        public float $impressions = 0.0,
        /** @var array<string, array{value: float, weight: float}> a ratio and what it is weighted by, to be combined from sums */
        public array $ratios = [],
    ) {}

    /**
     * Ratios of the by-company report and the metric each is weighted by when facts are combined: margin by the
     * buyer spend of the deals, CPM by impressions. The side says which facts count (a CPM paid is a buyer's).
     */
    public const array RATIO_WEIGHTS = [
        'margin' => ['weight' => 'dspSpend', 'sides' => [self::BUYER, self::SELLER]],
        'ecpmDsp' => ['weight' => 'impressions', 'sides' => [self::BUYER]],
        'ecpmSsp' => ['weight' => 'impressions', 'sides' => [self::SELLER]],
    ];
}

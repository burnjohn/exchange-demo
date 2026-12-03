<?php

namespace Exchange\Infrastructure\ClickHouse;

use Exchange\Infrastructure\ClickHouse\Query\StatisticsQuery;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Cache;

class StatisticService
{
    public function __construct(
        private readonly PlatformStatisticRepository $platformStatisticRepository,
    ) {}

    /**
     * @return LengthAwarePaginator<int, array<string|int, mixed>>
     */
    public function getPlatformStatistics(StatisticsQuery $dto): LengthAwarePaginator
    {
        $cacheKey = $dto->getCacheKey();
        $cacheMinutes = $dto->getCacheMinutes();
        if (! $cacheMinutes) {
            return $this->platformStatisticRepository->getStatistics($dto);
        }

        $data = Cache::get($cacheKey);
        if ($data === null) {
            $data = $this->platformStatisticRepository->getStatistics($dto);
            Cache::put($cacheKey, $data, now()->addMinutes($cacheMinutes));
        }

        return $data;
    }

    public function getPlatformStatisticsStream(StatisticsQuery $dto): \Generator
    {
        return $this->platformStatisticRepository->getStatisticsStream($dto);
    }
}

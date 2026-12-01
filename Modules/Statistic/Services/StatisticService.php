<?php

namespace Modules\Statistic\Services;

use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Cache;
use Modules\Statistic\DTO\QueryFiltersDTO;
use Modules\Statistic\Repositories\PlatformStatisticRepository;

class StatisticService
{
    public function __construct(
        private readonly PlatformStatisticRepository $platformStatisticRepository,
    ) {}

    /**
     * @return LengthAwarePaginator<int, array<string|int, mixed>>
     */
    public function getPlatformStatistics(QueryFiltersDTO $dto): LengthAwarePaginator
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

    public function getPlatformStatisticsStream(QueryFiltersDTO $dto): \Generator
    {
        return $this->platformStatisticRepository->getStatisticsStream($dto);
    }
}

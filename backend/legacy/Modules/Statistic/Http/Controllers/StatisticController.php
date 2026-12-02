<?php

namespace Modules\Statistic\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Modules\Statistic\DTO\QueryFiltersDTO;
use Modules\Statistic\Http\Requests\QueryFiltersRequest;
use Modules\Statistic\Services\StatisticService;

class StatisticController extends Controller
{
    public function __construct(
        private readonly StatisticService $service,
    ) {}

    public function getPlatformStatistics(QueryFiltersRequest $request): JsonResponse
    {
        $dto = QueryFiltersDTO::createFromRequest($request);
        $data = $this->service->getPlatformStatistics($dto);

        return response()->json($data);
    }
}

<?php

namespace App\Http\Controllers\Finance;

use App\Exports\FinancialReportExport;
use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Maatwebsite\Excel\Facades\Excel;
use Modules\Statistic\DTO\QueryFiltersDTO;
use Modules\Statistic\Http\Requests\QueryFiltersRequest;
use Modules\Statistic\Services\StatisticService;
use Modules\Statistic\Transformers\StatisticGroupedByDateTransformer;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class FinancialReportController extends Controller
{
    public function __construct(
        public StatisticService $statisticService,
    ) {}

    public function getFinancialReport(QueryFiltersRequest $request): JsonResponse
    {
        $dto = QueryFiltersDTO::createFromRequest($request);
        $data = $this->statisticService->getPlatformStatistics($dto);
        $data = StatisticGroupedByDateTransformer::transform($data, $dto);

        return response()->json($data);
    }

    public function downloadFinancialReport(QueryFiltersRequest $request): BinaryFileResponse
    {
        $dto = QueryFiltersDTO::createFromRequest($request);
        $data = $this->statisticService->getPlatformStatistics($dto);
        $data = StatisticGroupedByDateTransformer::transform($data, $dto);
        $export = new FinancialReportExport($data->items(), $dto);

        return Excel::download($export, 'FinancialReport', $dto->getDownloadFileFormat());
    }

    public function getFinancialReportByProfit(QueryFiltersRequest $request): JsonResponse
    {
        $dto = QueryFiltersDTO::createFromRequest($request);
        $dto->setDateGroup('history');

        $data = $this->statisticService->getPlatformStatistics($dto);
        $data = StatisticGroupedByDateTransformer::transform($data, $dto);

        return response()->json($data);
    }

    public function downloadFinancialReportByProfit(QueryFiltersRequest $request): BinaryFileResponse
    {
        $dto = QueryFiltersDTO::createFromRequest($request);
        $dto->setDateGroup('history');
        $data = $this->statisticService->getPlatformStatistics($dto);
        $data = StatisticGroupedByDateTransformer::transform($data, $dto);
        $export = new FinancialReportExport($data->items(), $dto, false);

        return Excel::download($export, 'FinancialReportByProfit', $dto->getDownloadFileFormat());
    }
}

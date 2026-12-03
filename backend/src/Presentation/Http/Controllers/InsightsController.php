<?php

declare(strict_types=1);

namespace Exchange\Presentation\Http\Controllers;

use Exchange\Application\Insights\AcknowledgeAnomaly;
use Exchange\Application\Insights\DetectAnomalies;
use Exchange\Application\Insights\ExportAnomalies;
use Exchange\Application\Insights\InsightsNotAllowed;
use Exchange\Application\Insights\ListAcknowledgements;
use Exchange\Domain\Access\Actor;
use Exchange\Domain\Insights\Acknowledgement;
use Exchange\Domain\Insights\Anomalies;
use Exchange\Domain\Reporting\InvalidReportRequest;
use Exchange\Presentation\Http\Middleware\RequireActor;
use Exchange\Presentation\Http\Requests\AcknowledgeHttpRequest;
use Exchange\Presentation\Http\Requests\AnomaliesHttpRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

/** Anomaly insights (spec 2026-12-03-anomaly-insights): the list, its export, acknowledgements. */
final class InsightsController
{
    public function anomalies(AnomaliesHttpRequest $request, DetectAnomalies $detect): JsonResponse
    {
        $data = $request->validated();

        try {
            $result = $detect->handle($this->actor($request), $data['day'], $data['metric'], $this->threshold($data), $this->company($data));
        } catch (InvalidReportRequest $e) {
            throw ValidationException::withMessages($e->errors);
        }

        return response()->json($result);
    }

    public function export(AnomaliesHttpRequest $request, ExportAnomalies $export): Response
    {
        $data = $request->validated();

        try {
            $file = $export->handle($this->actor($request), $data['day'], $data['metric'], $this->threshold($data), $this->company($data));
        } catch (InvalidReportRequest $e) {
            throw ValidationException::withMessages($e->errors);
        }

        return response($file['content'], 200, [
            'Content-Type' => 'text/csv; charset=utf-8',
            'Content-Disposition' => "attachment; filename=\"{$file['fileName']}\"",
        ]);
    }

    public function acknowledge(AcknowledgeHttpRequest $request, AcknowledgeAnomaly $acknowledge): JsonResponse
    {
        $data = $request->validated();

        $saved = $acknowledge->handle(
            $this->actor($request),
            (int) $data['companyId'],
            $data['day'],
            $data['metric'],
            $data['note'],
            $data['acknowledgedBy'] ?? null,
        );

        return response()->json($saved->toArray());
    }

    public function acknowledgements(Request $request, ListAcknowledgements $list): JsonResponse
    {
        $search = $request->query('search');

        try {
            $found = $list->handle($this->actor($request), is_string($search) ? $search : null);
        } catch (InsightsNotAllowed $e) {
            return response()->json(['message' => $e->getMessage()], 403);
        }

        return response()->json(['data' => array_map(fn (Acknowledgement $a): array => $a->toArray(), $found)]);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function threshold(array $data): float
    {
        return isset($data['threshold']) ? (float) $data['threshold'] : Anomalies::DEFAULT_THRESHOLD;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function company(array $data): ?int
    {
        return isset($data['companyId']) ? (int) $data['companyId'] : null;
    }

    private function actor(Request $request): Actor
    {
        /** @var Actor $actor */
        $actor = $request->attributes->get(RequireActor::ATTRIBUTE);

        return $actor;
    }
}

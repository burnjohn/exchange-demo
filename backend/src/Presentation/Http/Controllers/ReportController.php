<?php

declare(strict_types=1);

namespace Exchange\Presentation\Http\Controllers;

use Exchange\Application\Reporting\ExportReport;
use Exchange\Application\Reporting\RunReport;
use Exchange\Domain\Access\Actor;
use Exchange\Domain\Reporting\InvalidReportRequest;
use Exchange\Domain\Reporting\UnknownReport;
use Exchange\Presentation\Http\Middleware\RequireActor;
use Exchange\Presentation\Http\Requests\ReportHttpRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

final class ReportController
{
    public function run(ReportHttpRequest $request, string $name, RunReport $runReport): JsonResponse
    {
        try {
            $result = $runReport->handle($this->actor($request), $name, $request->toReportRequest());
        } catch (UnknownReport $e) {
            return response()->json(['message' => $e->getMessage()], 404);
        } catch (InvalidReportRequest $e) {
            throw ValidationException::withMessages($e->errors);
        }

        return response()->json($result->page);
    }

    public function export(ReportHttpRequest $request, string $name, ExportReport $exportReport): Response|JsonResponse
    {
        try {
            $file = $exportReport->handle($this->actor($request), $name, $request->toReportRequest(), $request->exportFormat());
        } catch (UnknownReport $e) {
            return response()->json(['message' => $e->getMessage()], 404);
        } catch (InvalidReportRequest $e) {
            throw ValidationException::withMessages($e->errors);
        }

        return response($file->content, 200, [
            'Content-Type' => $file->contentType,
            'Content-Disposition' => 'attachment; filename="'.$file->filename.'"',
        ]);
    }

    private function actor(ReportHttpRequest $request): Actor
    {
        /** @var Actor $actor */
        $actor = $request->attributes->get(RequireActor::ATTRIBUTE);

        return $actor;
    }
}

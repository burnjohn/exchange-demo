<?php

declare(strict_types=1);

namespace Exchange\Presentation\Http\Controllers;

use Exchange\Application\Reporting\RunTraffic;
use Exchange\Domain\Access\Actor;
use Exchange\Domain\Reporting\InvalidReportRequest;
use Exchange\Presentation\Http\Middleware\RequireActor;
use Exchange\Presentation\Http\Requests\TrafficHttpRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;

final class TrafficController
{
    public function run(TrafficHttpRequest $request, RunTraffic $runTraffic): JsonResponse
    {
        /** @var Actor $actor */
        $actor = $request->attributes->get(RequireActor::ATTRIBUTE);
        $data = $request->validated();

        try {
            $traffic = $runTraffic->handle(
                $actor,
                $data['period']['from'],
                $data['period']['to'],
                $data['measure'],
                isset($data['companyId']) ? (int) $data['companyId'] : null,
                $data['side'] ?? null,
                isset($data['managerId']) ? (int) $data['managerId'] : null,
            );
        } catch (InvalidReportRequest $e) {
            throw ValidationException::withMessages($e->errors);
        }

        return response()->json($traffic);
    }
}

<?php

declare(strict_types=1);

namespace Exchange\Presentation\Http\Controllers;

use Exchange\Application\Reporting\CompanyChangesNotAllowed;
use Exchange\Application\Reporting\RunCompanyChanges;
use Exchange\Domain\Access\Actor;
use Exchange\Presentation\Http\Middleware\RequireActor;
use Exchange\Presentation\Http\Requests\CompanyChangesHttpRequest;
use Illuminate\Http\JsonResponse;

final class CompanyChangesController
{
    public function run(CompanyChangesHttpRequest $request, RunCompanyChanges $runCompanyChanges): JsonResponse
    {
        /** @var Actor $actor */
        $actor = $request->attributes->get(RequireActor::ATTRIBUTE);
        $data = $request->validated();

        try {
            $changes = $runCompanyChanges->handle(
                $actor,
                $data['period']['from'],
                $data['period']['to'],
                isset($data['manager']) ? (int) $data['manager'] : null,
                $data['kind'] ?? null,
                $data['compare'] ?? 'previous',
            );
        } catch (CompanyChangesNotAllowed $e) {
            return response()->json(['message' => $e->getMessage()], 403);
        }

        return response()->json($changes);
    }
}

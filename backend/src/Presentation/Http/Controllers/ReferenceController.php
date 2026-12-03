<?php

declare(strict_types=1);

namespace Exchange\Presentation\Http\Controllers;

use Exchange\Application\Reference\GetReference;
use Exchange\Application\Reference\ReferenceNotAvailable;
use Exchange\Application\Reference\UnknownReference;
use Exchange\Presentation\Http\Middleware\RequireActor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

final class ReferenceController
{
    public function show(Request $request, string $name, GetReference $getReference): JsonResponse
    {
        try {
            return response()->json($getReference->handle($request->attributes->get(RequireActor::ATTRIBUTE), $name));
        } catch (UnknownReference $e) {
            return response()->json(['message' => $e->getMessage()], 404);
        } catch (ReferenceNotAvailable $e) {
            throw ValidationException::withMessages(['name' => [$e->getMessage()]]);
        }
    }
}

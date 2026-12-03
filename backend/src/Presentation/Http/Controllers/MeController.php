<?php

declare(strict_types=1);

namespace Exchange\Presentation\Http\Controllers;

use Exchange\Application\Access\DescribeActor;
use Exchange\Presentation\Http\Middleware\RequireActor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class MeController
{
    public function show(Request $request, DescribeActor $describeActor): JsonResponse
    {
        return response()->json($describeActor->handle($request->attributes->get(RequireActor::ATTRIBUTE)));
    }
}

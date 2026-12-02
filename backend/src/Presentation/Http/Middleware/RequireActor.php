<?php

declare(strict_types=1);

namespace Exchange\Presentation\Http\Middleware;

use Closure;
use Exchange\Application\Access\GetCurrentActor;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Every /api/v1 request runs for an actor. Nobody asking means 401, before anything else happens. */
final class RequireActor
{
    public const string ATTRIBUTE = 'actor';

    public function __construct(private readonly GetCurrentActor $currentActor) {}

    public function handle(Request $request, Closure $next): Response
    {
        $actor = $this->currentActor->handle($request->header('X-Persona'), $request->header('X-Company-Id'));
        if ($actor === null) {
            return response()->json(['message' => 'Unauthenticated: no actor on the request.'], 401);
        }

        $request->attributes->set(self::ATTRIBUTE, $actor);

        return $next($request);
    }
}

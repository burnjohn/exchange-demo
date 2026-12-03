<?php

use Exchange\Domain\Reporting\MetricNotAvailable;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Support\Facades\Route;

$app = Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        health: '/up',
        then: function (): void {
            // HTTP API v1 (backend/api/openapi.yaml): the onion backend's only entry point.
            Route::middleware('api')
                ->prefix('api/v1')
                ->group(base_path('routes/api-v1.php'));
        },
    )
    ->withCommands([__DIR__.'/../src/Infrastructure/Console'])
    ->withMiddleware(function (Middleware $middleware): void {
        //
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(fn ($request): bool => $request->is('api/*') || $request->expectsJson());
        // A metric no statistics table can give is the client's mistake, never a server error.
        $exceptions->render(fn (MetricNotAvailable $e) => response()->json(['message' => $e->getMessage()], 422));
    })->create();

// The onion layers live in backend/src (namespace root `Exchange\`).
$app->useAppPath(dirname(__DIR__).'/src');

// The database part lives next to backend/ (database/mysql, database/seed, database/clickhouse).
$app->useDatabasePath(dirname(__DIR__, 2).'/database');

return $app;

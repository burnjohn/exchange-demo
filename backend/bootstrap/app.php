<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Support\Facades\Route;

$app = Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        health: '/up',
        then: function (): void {
            // Stateless JSON API for the SPA: no session, no CSRF, no authentication in the workshop.
            Route::middleware('api')
                ->prefix('web-api')
                ->group(base_path('routes/web-api.php'));
        },
    )
    ->withCommands([__DIR__.'/../legacy/app/Console/Commands'])
    ->withMiddleware(function (Middleware $middleware): void {
        //
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(fn ($request): bool => $request->is('web-api/*') || $request->expectsJson());
    })->create();

// Legacy code lives in backend/legacy until the onion layers replace it (R2-R8).
$app->useAppPath(dirname(__DIR__).'/legacy/app');

// The database part lives next to backend/ (database/mysql, database/seed, database/clickhouse).
$app->useDatabasePath(dirname(__DIR__, 2).'/database');

return $app;

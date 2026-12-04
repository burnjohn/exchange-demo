<?php

use Exchange\Presentation\Http\Controllers\CompanyChangesController;
use Exchange\Presentation\Http\Controllers\CompanyController;
use Exchange\Presentation\Http\Controllers\MeController;
use Exchange\Presentation\Http\Controllers\ReferenceController;
use Exchange\Presentation\Http\Controllers\ReportController;
use Exchange\Presentation\Http\Controllers\TrafficController;
use Exchange\Presentation\Http\Middleware\RequireActor;
use Illuminate\Support\Facades\Route;

/*
| HTTP API v1 (contract: backend/api/openapi.yaml). Prefixed with "api/v1" in bootstrap/app.php.
| Every route runs for an actor; without one the answer is 401.
*/
Route::middleware(RequireActor::class)->group(function (): void {
    Route::get('/me', [MeController::class, 'show'])->name('v1.me');
    Route::get('/reference/{name}', [ReferenceController::class, 'show'])->name('v1.reference');
    // Before the generic `{name}` routes: it has its own request and is exchange-only (403).
    Route::post('/reports/company-changes', [CompanyChangesController::class, 'run'])->name('v1.reports.company-changes');
    // Also before `{name}`: its own request and response, open to every persona with the scope of the actor (422 for what it may not send).
    Route::post('/reports/traffic', [TrafficController::class, 'run'])->name('v1.reports.traffic');
    Route::post('/reports/{name}', [ReportController::class, 'run'])->name('v1.reports.run');
    Route::post('/reports/{name}/export', [ReportController::class, 'export'])->name('v1.reports.export');
    Route::get('/companies/links', [CompanyController::class, 'links'])->name('v1.companies.links');
    Route::post('/companies/links', [CompanyController::class, 'link'])->name('v1.companies.link');
    Route::get('/companies/link-suggestions', [CompanyController::class, 'suggestions'])->name('v1.companies.suggestions');
});

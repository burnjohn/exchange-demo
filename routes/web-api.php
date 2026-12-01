<?php

use App\Http\Controllers\CountryController;
use App\Http\Controllers\DspController;
use App\Http\Controllers\Finance\AllCompaniesController;
use App\Http\Controllers\Finance\FinancialReportController;
use App\Http\Controllers\SspController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;
use Modules\Statistic\Http\Controllers\StatisticController;

/*
|--------------------------------------------------------------------------
| SPA API
|--------------------------------------------------------------------------
|
| Prefixed with "web-api" in bootstrap/app.php. The frontend resolves URLs by route names
| from resources/js/routes.json, regenerate it with "php artisan routes:export" after changes.
|
*/

Route::prefix('finance')->group(function () {
    Route::post('/financial-report', [FinancialReportController::class, 'getFinancialReport'])->name('finance.financial-report');
    Route::post('/financial-report/download', [FinancialReportController::class, 'downloadFinancialReport'])->name('finance.financial-report.download');
    Route::post('/financial-report-by-profit', [FinancialReportController::class, 'getFinancialReportByProfit'])->name('finance.financial-report-by-profit');
    Route::post('/financial-report-by-profit/download', [FinancialReportController::class, 'downloadFinancialReportByProfit'])->name('finance.financial-report-by-profit.download');

    Route::get('/allcompanies/list-statuses', [AllCompaniesController::class, 'getListCompanyStatuses'])->name('finance.allcompanies.listStatuses');
    Route::get('/allcompanies/list-potential', [AllCompaniesController::class, 'getListCompanyPotential'])->name('finance.allcompanies.listPotential');
});

Route::post('/statistics/platform-statistic', [StatisticController::class, 'getPlatformStatistics'])->name('statistics.platform-statistic');

Route::get('/ssp/companies', [SspController::class, 'getSspCompanies'])->name('ssp.companies');
Route::get('/ssp/integration-types', [SspController::class, 'getSSPIntegrationsTypes'])->name('ssp.integrationTypes');

Route::get('/dsp/companies', [DspController::class, 'getDspCompanies'])->name('dsp.companies');
Route::get('/dsp/integration-types', [DspController::class, 'getDSPIntegrationsTypes'])->name('dsp.integrationTypes');

Route::get('/users/list/users', [UserController::class, 'users'])->name('users.list.users');

Route::get('/countries', [CountryController::class, 'getCountries'])->name('countries');
Route::get('/country-groups', [CountryController::class, 'getCountryGroups'])->name('countries.groups');

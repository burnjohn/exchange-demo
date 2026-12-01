<?php

namespace App\Http\Controllers\Finance;

use App\Enums\CompanyPotential;
use App\Enums\CompanyStatus;
use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class AllCompaniesController extends Controller
{
    public function getListCompanyStatuses(): JsonResponse
    {
        return response()->json(array_column(CompanyStatus::cases(), 'value'));
    }

    public function getListCompanyPotential(): JsonResponse
    {
        return response()->json(array_column(CompanyPotential::cases(), 'value'));
    }
}

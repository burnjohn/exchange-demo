<?php

namespace App\Http\Controllers;

use App\Models\DspCompany;
use App\Models\SettingsDsp;
use Illuminate\Http\JsonResponse;

class DspController extends Controller
{
    public function getDspCompanies(): JsonResponse
    {
        $companies = DspCompany::query()
            ->orderBy('name')
            ->paginate(perPage: 1000);

        return response()->json($companies);
    }

    public function getDSPIntegrationsTypes(): JsonResponse
    {
        return response()->json([
            ['name' => ' Open RTB', 'code' => SettingsDsp::INTEGRATION_RTB],
            ['name' => ' Prebid', 'code' => SettingsDsp::INTEGRATION_PREBID],
            ['name' => ' VAST', 'code' => SettingsDsp::INTEGRATION_VAST],
        ]);
    }
}

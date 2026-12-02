<?php

namespace App\Http\Controllers;

use App\Models\SettingsSsp;
use App\Models\SspCompany;
use Illuminate\Http\JsonResponse;

class SspController extends Controller
{
    public function getSspCompanies(): JsonResponse
    {
        $companies = SspCompany::query()
            ->orderBy('name')
            ->paginate(perPage: 1000);

        return response()->json($companies);
    }

    public function getSSPIntegrationsTypes(): JsonResponse
    {
        return response()->json([
            ['name' => ' Open RTB', 'code' => SettingsSsp::INTEGRATION_RTB],
            ['name' => ' Prebid', 'code' => SettingsSsp::INTEGRATION_PREBID],
            ['name' => ' VAST', 'code' => SettingsSsp::INTEGRATION_VAST],
            ['name' => ' GetPublica', 'code' => SettingsSsp::INTEGRATION_GETPUBLICA],
            ['name' => ' Nimbus', 'code' => SettingsSsp::INTEGRATION_NIMBUS],
            ['name' => ' Pow', 'code' => SettingsSsp::INTEGRATION_POW],
        ]);
    }
}

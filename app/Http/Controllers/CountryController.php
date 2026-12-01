<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;

class CountryController extends Controller
{
    public function getCountries(): JsonResponse
    {
        return response()->json(config('countries.countries'));
    }

    public function getCountryGroups(): JsonResponse
    {
        return response()->json(config('countries.groups'));
    }
}

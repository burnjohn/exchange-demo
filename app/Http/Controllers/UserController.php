<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;

class UserController extends Controller
{
    /**
     * Managers with the companies assigned to them. The frontend filters managers by these lists.
     */
    public function users(): JsonResponse
    {
        $users = User::query()
            ->with([
                'accountListSsp:id,name,account_manager_id',
                'accountListDsp:id,name,account_manager_id',
                'bizdevListSsp:id,name,manager_id',
                'bizdevListDsp:id,name,manager_id',
            ])
            ->orderBy('name')
            ->paginate(perPage: 1000);

        return response()->json($users);
    }
}

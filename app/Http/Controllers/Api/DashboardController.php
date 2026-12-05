<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\DashboardService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function __construct(
        protected DashboardService $dashboardService
    ) {}

    public function kpis(Request $request): JsonResponse
    {
        $kpis = $this->dashboardService->kpis($request->user());

        return response()->json([
            'data' => $kpis,
        ]);
    }

    public function alerts(Request $request): JsonResponse
    {
        $alerts = $this->dashboardService->alerts($request->user());

        return response()->json([
            'data' => $alerts,
        ]);
    }
}


<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\SettingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SettingController extends Controller
{
    public function __construct(
        protected SettingService $settingService
    ) {}

    public function index(): JsonResponse
    {
        return response()->json([
            'data' => $this->settingService->getAll(),
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'settings' => 'required|array',
        ]);

        $settings = $this->settingService->update($validated['settings'], $request->ip());

        return response()->json([
            'message' => 'تم تحديث الإعدادات بنجاح',
            'data' => $settings,
        ]);
    }

    public function uploadLogo(Request $request): JsonResponse
    {
        $request->validate([
            'logo' => 'required|image|mimes:jpeg,png,jpg|max:2048',
        ]);

        $path = $this->settingService->uploadLogo($request->file('logo'), $request->ip());

        return response()->json([
            'message' => 'تم رفع الشعار بنجاح',
            'path' => $path,
        ]);
    }
}


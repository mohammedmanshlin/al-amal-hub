<?php

namespace App\Http\Controllers\Api;

use App\Enums\ServiceCategory;
use App\Http\Controllers\Controller;
use App\Models\Service;
use App\Services\CatalogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ServiceController extends Controller
{
    public function __construct(
        protected CatalogService $catalogService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $services = $this->catalogService->listServices($request->only(['category', 'is_active']));

        return response()->json([
            'data' => $services,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:150',
            'category' => ['required', Rule::enum(ServiceCategory::class)],
            'description' => 'nullable|string',
            'is_active' => 'nullable|boolean',
        ]);

        $service = $this->catalogService->createService($validated, $request->ip());

        return response()->json([
            'data' => $service,
        ], 201);
    }

    public function show(int $id): JsonResponse
    {
        $service = Service::with('packages')->findOrFail($id);

        return response()->json([
            'data' => $service,
        ]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $service = Service::findOrFail($id);

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:150',
            'category' => ['sometimes', 'required', Rule::enum(ServiceCategory::class)],
            'description' => 'nullable|string',
        ]);

        $updated = $this->catalogService->updateService($service, $validated, $request->ip());

        return response()->json([
            'data' => $updated,
        ]);
    }

    public function deactivate(Request $request, int $id): JsonResponse
    {
        $service = Service::findOrFail($id);
        $deactivated = $this->catalogService->deactivateService($service, $request->ip());

        return response()->json([
            'message' => 'تم تعطيل الخدمة بنجاح',
            'data' => $deactivated,
        ]);
    }

    public function activate(Request $request, int $id): JsonResponse
    {
        $service = Service::findOrFail($id);
        $activated = $this->catalogService->activateService($service, $request->ip());

        return response()->json([
            'message' => 'تم تفعيل الخدمة بنجاح',
            'data' => $activated,
        ]);
    }
}


<?php

namespace App\Http\Controllers\Api;

use App\Enums\PackageDurationUnit;
use App\Http\Controllers\Controller;
use App\Models\Package;
use App\Services\CatalogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PackageController extends Controller
{
    public function __construct(
        protected CatalogService $catalogService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $packages = $this->catalogService->listPackages($request->only(['service_id', 'duration_unit', 'is_active']));

        return response()->json([
            'data' => $packages,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'service_id' => 'required|exists:services,id',
            'name' => 'required|string|max:150',
            'duration_unit' => ['required', Rule::enum(PackageDurationUnit::class)],
            'duration_count' => 'nullable|integer|min:1',
            'price' => 'required|numeric|min:0',
            'terms' => 'nullable|string',
            'is_active' => 'nullable|boolean',
        ]);

        $package = $this->catalogService->createPackage($validated, $request->ip());

        return response()->json([
            'data' => $package->load('service'),
        ], 201);
    }

    public function show(int $id): JsonResponse
    {
        $package = Package::with('service')->findOrFail($id);

        return response()->json([
            'data' => $package,
        ]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $package = Package::findOrFail($id);

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:150',
            'duration_unit' => ['sometimes', 'required', Rule::enum(PackageDurationUnit::class)],
            'duration_count' => 'nullable|integer|min:1',
            'price' => 'sometimes|required|numeric|min:0',
            'terms' => 'nullable|string',
        ]);

        $updated = $this->catalogService->updatePackage($package, $validated, $request->ip());

        return response()->json([
            'data' => $updated->load('service'),
        ]);
    }

    public function deactivate(Request $request, int $id): JsonResponse
    {
        $package = Package::findOrFail($id);
        $deactivated = $this->catalogService->deactivatePackage($package, $request->ip());

        return response()->json([
            'message' => 'تم تعطيل الباقة بنجاح',
            'data' => $deactivated,
        ]);
    }

    public function activate(Request $request, int $id): JsonResponse
    {
        $package = Package::findOrFail($id);
        $activated = $this->catalogService->activatePackage($package, $request->ip());

        return response()->json([
            'message' => 'تم تفعيل الباقة بنجاح',
            'data' => $activated,
        ]);
    }
}


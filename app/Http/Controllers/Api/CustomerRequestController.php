<?php

namespace App\Http\Controllers\Api;

use App\Enums\CustomerRequestStatus;
use App\Enums\CustomerRequestType;
use App\Http\Controllers\Controller;
use App\Models\CustomerRequest;
use App\Services\CustomerRequestService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CustomerRequestController extends Controller
{
    public function __construct(
        protected CustomerRequestService $requestService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $requests = $this->requestService->list(
            $request->only(['customer_id', 'status', 'request_type']),
            (int) $request->input('per_page', 15)
        );

        return response()->json($requests);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'customer_id' => 'required|exists:customers,id',
            'request_type' => ['required', Rule::enum(CustomerRequestType::class)],
            'package_id' => 'nullable|exists:packages,id',
            'details' => 'nullable|string',
            'handled_by' => 'nullable|exists:users,id',
        ]);

        $created = $this->requestService->create($validated, $request->ip());

        return response()->json([
            'data' => $created->load(['customer', 'package']),
        ], 201);
    }

    public function show(int $id): JsonResponse
    {
        $customerRequest = CustomerRequest::with(['customer', 'package', 'handler'])->findOrFail($id);

        return response()->json([
            'data' => $customerRequest,
        ]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $customerRequest = CustomerRequest::findOrFail($id);

        $validated = $request->validate([
            'package_id' => 'nullable|exists:packages,id',
            'details' => 'nullable|string',
            'handled_by' => 'nullable|exists:users,id',
        ]);

        $updated = $this->requestService->update($customerRequest, $validated, $request->ip());

        return response()->json([
            'data' => $updated->load(['customer', 'package', 'handler']),
        ]);
    }

    public function changeStatus(Request $request, int $id): JsonResponse
    {
        $customerRequest = CustomerRequest::findOrFail($id);

        $validated = $request->validate([
            'status' => ['required', Rule::enum(CustomerRequestStatus::class)],
            'handled_by' => 'nullable|exists:users,id',
        ]);

        $status = CustomerRequestStatus::from($validated['status']);
        $updated = $this->requestService->changeStatus(
            $customerRequest,
            $status,
            $validated['handled_by'] ?? null,
            $request->ip()
        );

        return response()->json([
            'message' => 'تم تحديث حالة الطلب بنجاح',
            'data' => $updated,
        ]);
    }
}


<?php

namespace App\Http\Controllers\Api;

use App\Enums\ContractStatus;
use App\Http\Controllers\Controller;
use App\Models\Contract;
use App\Services\ContractService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ContractController extends Controller
{
    public function __construct(
        protected ContractService $contractService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $contracts = $this->contractService->list(
            $request->only(['customer_id', 'status']),
            (int) $request->input('per_page', 15)
        );

        return response()->json($contracts);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'contract_number' => 'nullable|string|max:50|unique:contracts,contract_number',
            'customer_id' => 'required|exists:customers,id',
            'title' => 'required|string|max:200',
            'start_date' => 'required|date',
            'end_date' => 'nullable|date|after_or_equal:start_date',
            'terms_text' => 'nullable|string',
        ]);

        $contract = $this->contractService->create($validated, $request->ip());

        return response()->json([
            'data' => $contract->load('customer'),
        ], 201);
    }

    public function show(int $id): JsonResponse
    {
        $contract = Contract::with(['customer', 'creator', 'subscriptions'])->findOrFail($id);

        return response()->json([
            'data' => $contract,
        ]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $contract = Contract::findOrFail($id);

        $validated = $request->validate([
            'title' => 'sometimes|required|string|max:200',
            'start_date' => 'sometimes|required|date',
            'end_date' => 'nullable|date|after_or_equal:start_date',
            'terms_text' => 'nullable|string',
        ]);

        $updated = $this->contractService->update($contract, $validated, $request->ip());

        return response()->json([
            'data' => $updated->load('customer'),
        ]);
    }

    public function uploadFile(Request $request, int $id): JsonResponse
    {
        $contract = Contract::findOrFail($id);

        $request->validate([
            'file' => 'required|file|mimes:pdf|max:10240', // 10MB PDF
        ]);

        $path = $this->contractService->uploadFile($contract, $request->file('file'), $request->ip());

        return response()->json([
            'message' => 'تم رفع ملف العقد بنجاح',
            'file_path' => $path,
        ]);
    }

    public function downloadFile(int $id): BinaryFileResponse
    {
        $contract = Contract::findOrFail($id);

        if (! $contract->file_path || ! Storage::disk('local')->exists($contract->file_path)) {
            abort(404, 'ملف العقد غير موجود');
        }

        return response()->download(
            Storage::disk('local')->path($contract->file_path),
            "contract-{$contract->contract_number}.pdf",
            ['Content-Type' => 'application/pdf']
        );
    }

    public function changeStatus(Request $request, int $id): JsonResponse
    {
        $contract = Contract::findOrFail($id);

        $validated = $request->validate([
            'status' => ['required', Rule::enum(ContractStatus::class)],
        ]);

        $newStatus = ContractStatus::from($validated['status']);
        $updated = $this->contractService->changeStatus($contract, $newStatus, $request->ip());

        return response()->json([
            'message' => 'تم تحديث حالة العقد بنجاح',
            'data' => $updated,
        ]);
    }
}


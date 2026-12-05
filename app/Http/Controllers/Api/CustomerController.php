<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Customer\CreateCustomerRequest;
use App\Http\Requests\Customer\UpdateCustomerRequest;
use App\Http\Resources\CustomerResource;
use App\Models\Customer;
use App\Services\CustomerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CustomerController extends Controller
{
    public function __construct(
        protected CustomerService $customerService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $customers = $this->customerService->list(
            $request->only(['search', 'customer_type', 'is_active']),
            (int) $request->input('per_page', 15)
        );

        return CustomerResource::collection($customers)->response();
    }

    public function store(CreateCustomerRequest $request): JsonResponse
    {
        $result = $this->customerService->create($request->validated(), $request->ip());

        $response = [
            'data' => new CustomerResource($result['customer']),
        ];

        if (! empty($result['duplicate_warnings'])) {
            $response['duplicate_warnings'] = $result['duplicate_warnings'];
        }

        return response()->json($response, 201);
    }

    public function show(int $id): JsonResponse
    {
        $customer = Customer::findOrFail($id);

        return (new CustomerResource($customer))->response();
    }

    public function update(UpdateCustomerRequest $request, int $id): JsonResponse
    {
        $customer = Customer::findOrFail($id);
        $result = $this->customerService->update($customer, $request->validated(), $request->ip());

        $response = [
            'data' => new CustomerResource($result['customer']),
        ];

        if (! empty($result['duplicate_warnings'])) {
            $response['duplicate_warnings'] = $result['duplicate_warnings'];
        }

        return response()->json($response);
    }

    public function deactivate(Request $request, int $id): JsonResponse
    {
        $customer = Customer::findOrFail($id);
        $deactivated = $this->customerService->deactivate($customer, $request->ip());

        return response()->json([
            'message' => 'تم تعطيل سجل العميل بنجاح',
            'data' => new CustomerResource($deactivated),
        ]);
    }

    public function activate(Request $request, int $id): JsonResponse
    {
        $customer = Customer::findOrFail($id);
        $activated = $this->customerService->activate($customer, $request->ip());

        return response()->json([
            'message' => 'تم تفعيل سجل العميل بنجاح',
            'data' => new CustomerResource($activated),
        ]);
    }

    public function checkDuplicates(Request $request): JsonResponse
    {
        $warnings = $this->customerService->checkDuplicates(
            $request->input('phone'),
            $request->input('id_number'),
            $request->input('email'),
            $request->filled('exclude_id') ? (int) $request->input('exclude_id') : null
        );

        return response()->json([
            'has_duplicates' => ! empty($warnings),
            'duplicate_warnings' => $warnings,
        ]);
    }

    public function profile(int $id): JsonResponse
    {
        $customer = Customer::findOrFail($id);
        $profile = $this->customerService->getProfile($customer);

        return (new CustomerResource($profile))->response();
    }

    public function statement(int $id): JsonResponse
    {
        $customer = Customer::with(['invoices.items', 'invoices.payments'])->findOrFail($id);

        $totalBilled = '0.00';
        $totalPaid = '0.00';
        $totalOverdue = '0.00';
        $today = now()->toDateString();

        foreach ($customer->invoices as $inv) {
            if ($inv->status->value !== 'VOID') {
                $totalBilled = bcadd($totalBilled, (string) $inv->total_amount, 2);
                $totalPaid = bcadd($totalPaid, (string) $inv->paid_amount, 2);

                if (in_array($inv->status->value, ['ISSUED', 'PARTIALLY_PAID'], true) && $inv->due_date->format('Y-m-d') < $today) {
                    $rem = bcsub((string) $inv->total_amount, (string) $inv->paid_amount, 2);
                    $totalOverdue = bcadd($totalOverdue, $rem, 2);
                }
            }
        }

        $totalRemaining = bcsub($totalBilled, $totalPaid, 2);

        return response()->json([
            'customer' => new CustomerResource($customer),
            'summary' => [
                'total_billed' => $totalBilled,
                'total_paid' => $totalPaid,
                'total_remaining' => $totalRemaining,
                'total_overdue' => $totalOverdue,
            ],
            'invoices' => $customer->invoices,
        ]);
    }
}

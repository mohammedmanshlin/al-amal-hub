<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreCustomerRequest;
use App\Http\Requests\UpdateCustomerRequest;
use App\Models\Customer;
use App\Services\AuditLogger;
use App\Services\CustomerCodeService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CustomerController extends Controller
{
    public function __construct(
        private readonly CustomerCodeService $codeService,
        private readonly AuditLogger $auditLogger,
    ) {}

    /**
     * GET /api/customers
     * List customers with instant search, type/status filtering, and pagination.
     */
    public function index(Request $request): JsonResponse
    {
        $perPage = (int) $request->integer('per_page', 10);
        $perPage = max(1, min($perPage, 100));

        $allowedSorts = ['id', 'customer_code', 'name', 'type', 'status', 'created_at'];
        $sortBy = in_array($request->string('sort_by')->toString(), $allowedSorts, true)
            ? $request->string('sort_by')->toString()
            : 'created_at';
        $sortDir = strtolower($request->string('sort_dir', 'desc')->toString()) === 'asc' ? 'asc' : 'desc';

        $paginator = Customer::query()
            ->with(['primaryContact'])
            ->withCount(['contacts', 'notes'])
            ->search($request->query('search'))
            ->ofType($request->query('type'))
            ->ofStatus($request->query('status'))
            ->orderBy($sortBy, $sortDir)
            ->orderByDesc('id')
            ->paginate($perPage);

        $statusCounts = Customer::query()
            ->select('status', DB::raw('COUNT(*) as total'))
            ->groupBy('status')
            ->pluck('total', 'status');

        $stats = [
            'total' => (int) $statusCounts->sum(),
            'active' => (int) ($statusCounts['active'] ?? 0),
            'lead' => (int) ($statusCounts['lead'] ?? 0),
            'suspended' => (int) ($statusCounts['suspended'] ?? 0),
            'archived' => (int) ($statusCounts['archived'] ?? 0),
        ];

        return response()->json([
            'success' => true,
            'message' => 'تم جلب قائمة العملاء بنجاح.',
            'data' => $paginator->items(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
                'from' => $paginator->firstItem(),
                'to' => $paginator->lastItem(),
                'stats' => $stats,
            ],
        ]);
    }

    /**
     * POST /api/customers
     * Create a new customer with auto-generated sequential code and optional contacts.
     */
    public function store(StoreCustomerRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $contactsData = $validated['contacts'] ?? [];
        unset($validated['contacts']);

        $validated['status'] = $validated['status'] ?? 'active';
        if (! isset($validated['created_by']) && $request->header('X-User-Id')) {
            $validated['created_by'] = (int) $request->header('X-User-Id');
        }

        $customer = DB::transaction(function () use ($validated, $contactsData): Customer {
            $validated['customer_code'] = $this->codeService->generateNextCode();

            $customer = Customer::create($validated);

            if (! empty($contactsData)) {
                $hasPrimary = false;
                foreach ($contactsData as $index => $contact) {
                    $isPrimary = (bool) ($contact['is_primary'] ?? false);
                    if ($isPrimary && $hasPrimary) {
                        $isPrimary = false;
                    }
                    if ($isPrimary) {
                        $hasPrimary = true;
                    }
                    $contactsData[$index]['is_primary'] = $isPrimary;
                }

                if (! $hasPrimary) {
                    $contactsData[0]['is_primary'] = true;
                }

                foreach ($contactsData as $contact) {
                    $customer->contacts()->create([
                        'contact_name' => $contact['contact_name'],
                        'position' => $contact['position'] ?? null,
                        'phone' => $contact['phone'],
                        'email' => $contact['email'] ?? null,
                        'is_primary' => $contact['is_primary'],
                    ]);
                }
            }

            return $customer->load(['contacts', 'notes']);
        });

        $this->auditLogger->record('customer.created', 'customers', $customer->id, [
            'customer_code' => $customer->customer_code,
            'name' => $customer->name,
            'type' => $customer->type,
            'status' => $customer->status,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'تم تسجيل العميل بنجاح.',
            'data' => $customer,
        ], 201);
    }

    /**
     * GET /api/customers/{id}
     * Customer 360° unified profile.
     */
    public function show(int $id): JsonResponse
    {
        $customer = Customer::query()
            ->with(['contacts', 'notes'])
            ->findOrFail($id);

        return response()->json([
            'success' => true,
            'message' => 'تم جلب الملف الموحد للعميل بنجاح.',
            'data' => [
                'customer' => $customer,
                'contacts' => $customer->contacts,
                'notes' => $customer->notes,
                'subscriptions' => [],
                'bookings' => [],
                'invoices' => [],
                'training_programs' => [],
                'summary' => [
                    'contacts_count' => $customer->contacts->count(),
                    'notes_count' => $customer->notes->count(),
                    'subscriptions_count' => 0,
                    'bookings_count' => 0,
                    'invoices_count' => 0,
                    'training_programs_count' => 0,
                ],
            ],
        ]);
    }

    /**
     * PUT /api/customers/{id}
     * Update customer information or status (active, lead, suspended, archived).
     */
    public function update(UpdateCustomerRequest $request, int $id): JsonResponse
    {
        $customer = Customer::findOrFail($id);
        $before = $customer->only([
            'name', 'type', 'phone', 'email', 'national_id_or_cr', 'sector', 'status', 'address',
        ]);

        $customer->fill($request->validated());
        $customer->save();

        $customer->load(['contacts', 'notes']);

        $this->auditLogger->record('customer.updated', 'customers', $customer->id, [
            'customer_code' => $customer->customer_code,
            'before' => $before,
            'after' => $customer->only(array_keys($before)),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'تم تحديث بيانات العميل بنجاح.',
            'data' => $customer,
        ]);
    }

    /**
     * DELETE /api/customers/{id}
     * Soft Delete (FR-005): archives and soft-deletes the customer without losing history.
     */
    public function destroy(int $id): JsonResponse
    {
        $customer = Customer::findOrFail($id);

        DB::transaction(function () use ($customer): void {
            if ($customer->status !== 'archived') {
                $customer->status = 'archived';
                $customer->save();
            }

            $customer->delete();
        });

        $this->auditLogger->record('customer.soft_deleted', 'customers', $customer->id, [
            'customer_code' => $customer->customer_code,
            'name' => $customer->name,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'تم أرشفة وحذف العميل منطقيًا بنجاح (مع الاحتفاظ بالسجلات التاريخية).',
        ]);
    }
}

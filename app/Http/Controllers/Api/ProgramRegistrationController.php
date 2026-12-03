<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\CancelProgramRegistrationRequest;
use App\Http\Requests\CreateProgramRegistrationRequest;
use App\Http\Resources\ProgramRegistrationResource;
use App\Models\ProgramRegistration;
use App\Services\ProgramService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProgramRegistrationController extends Controller
{
    public function __construct(
        protected ProgramService $programService
    ) {}

    public function index(int $programId, Request $request): JsonResponse
    {
        $filters = $request->only(['status']);
        $perPage = (int) $request->input('per_page', 15);

        $registrations = $this->programService->listRegistrations($programId, $filters, $perPage);

        return response()->json([
            'data' => ProgramRegistrationResource::collection($registrations->items()),
            'meta' => [
                'current_page' => $registrations->currentPage(),
                'per_page' => $registrations->perPage(),
                'total' => $registrations->total(),
                'last_page' => $registrations->lastPage(),
            ],
        ]);
    }

    public function show(int $id): JsonResponse
    {
        $registration = $this->programService->getRegistration($id);

        return response()->json([
            'data' => new ProgramRegistrationResource($registration),
        ]);
    }

    public function store(CreateProgramRegistrationRequest $request, int $programId): JsonResponse
    {
        $registration = $this->programService->register($programId, $request->validated(), $request->ip());

        return response()->json([
            'data' => new ProgramRegistrationResource($registration),
            'message' => 'تم تسجيل العميل بنجاح بحالة PENDING',
        ], 201);
    }

    public function confirm(int $id, Request $request): JsonResponse
    {
        $registration = ProgramRegistration::findOrFail($id);
        $confirmed = $this->programService->confirmRegistration($registration, $request->ip());

        $statusMessage = $confirmed->status->value === 'WAITLISTED'
            ? 'تم تحويل التسجيل إلى قائمة الانتظار لاكتمال سعة البرنامج'
            : 'تم تأكيد التسجيل بنجاح';

        return response()->json([
            'data' => new ProgramRegistrationResource($confirmed),
            'message' => $statusMessage,
        ]);
    }

    public function promote(int $id, Request $request): JsonResponse
    {
        $registration = ProgramRegistration::findOrFail($id);
        $promoted = $this->programService->promoteWaitlisted($registration, $request->ip());

        return response()->json([
            'data' => new ProgramRegistrationResource($promoted),
            'message' => 'تم ترقية التسجيل بنجاح إلى مؤكد',
        ]);
    }

    public function cancel(CancelProgramRegistrationRequest $request, int $id): JsonResponse
    {
        $registration = ProgramRegistration::findOrFail($id);
        $result = $this->programService->cancelRegistration($registration, $request->validated('reason'), $request->ip());

        return response()->json([
            'data' => new ProgramRegistrationResource($result['registration']),
            'warnings' => $result['warnings'],
            'message' => 'تم إلغاء التسجيل بنجاح',
        ]);
    }
}


<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\CancelProgramSessionRequest;
use App\Http\Requests\CreateProgramSessionRequest;
use App\Http\Requests\RecordAttendanceRequest;
use App\Http\Requests\UpdateProgramSessionRequest;
use App\Http\Resources\ProgramSessionResource;
use App\Http\Resources\SessionAttendanceResource;
use App\Models\ProgramSession;
use App\Services\ProgramService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProgramSessionController extends Controller
{
    public function __construct(
        protected ProgramService $programService
    ) {}

    public function index(int $programId): JsonResponse
    {
        $sessions = $this->programService->listSessions($programId);

        return response()->json([
            'data' => ProgramSessionResource::collection($sessions),
        ]);
    }

    public function show(int $id): JsonResponse
    {
        $session = $this->programService->getSession($id);

        return response()->json([
            'data' => new ProgramSessionResource($session),
        ]);
    }

    public function store(CreateProgramSessionRequest $request, int $programId): JsonResponse
    {
        $session = $this->programService->createSession($programId, $request->validated(), $request->ip());

        return response()->json([
            'data' => new ProgramSessionResource($session),
            'message' => 'تم إنشاء جلسة البرنامج بنجاح',
        ], 201);
    }

    public function update(UpdateProgramSessionRequest $request, int $id): JsonResponse
    {
        $session = ProgramSession::findOrFail($id);
        $updated = $this->programService->updateSession($session, $request->validated(), $request->ip());

        return response()->json([
            'data' => new ProgramSessionResource($updated),
            'message' => 'تم تحديث جلسة البرنامج بنجاح',
        ]);
    }

    public function cancel(CancelProgramSessionRequest $request, int $id): JsonResponse
    {
        $session = ProgramSession::findOrFail($id);
        $cancelled = $this->programService->cancelSession($session, $request->validated('reason'), $request->ip());

        return response()->json([
            'data' => new ProgramSessionResource($cancelled),
            'message' => 'تم إلغاء جلسة البرنامج بنجاح',
        ]);
    }

    public function getAttendance(int $id): JsonResponse
    {
        $session = ProgramSession::findOrFail($id);
        $attendance = $this->programService->getAttendance($session);

        return response()->json([
            'data' => SessionAttendanceResource::collection($attendance),
        ]);
    }

    public function recordAttendance(RecordAttendanceRequest $request, int $id): JsonResponse
    {
        $session = ProgramSession::findOrFail($id);
        $attendance = $this->programService->recordAttendance($session, $request->validated('records'), $request->ip());

        return response()->json([
            'data' => SessionAttendanceResource::collection($attendance),
            'message' => 'تم تسجيل الحضور بنجاح',
        ]);
    }
}


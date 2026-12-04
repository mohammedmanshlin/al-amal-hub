<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\CreateProgramRequest;
use App\Http\Requests\UpdateProgramRequest;
use App\Http\Resources\ProgramResource;
use App\Models\Program;
use App\Services\ProgramService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProgramController extends Controller
{
    public function __construct(
        protected ProgramService $programService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $filters = $request->only(['status', 'program_type', 'from_date', 'to_date']);
        $perPage = (int) $request->input('per_page', 15);

        $programs = $this->programService->listPrograms($filters, $perPage);

        return response()->json([
            'data' => ProgramResource::collection($programs->items()),
            'meta' => [
                'current_page' => $programs->currentPage(),
                'per_page' => $programs->perPage(),
                'total' => $programs->total(),
                'last_page' => $programs->lastPage(),
            ],
        ]);
    }

    public function show(int $id): JsonResponse
    {
        $program = $this->programService->getProgram($id);

        return response()->json([
            'data' => new ProgramResource($program),
        ]);
    }

    public function store(CreateProgramRequest $request): JsonResponse
    {
        $program = $this->programService->createProgram($request->validated(), $request->ip());

        return response()->json([
            'data' => new ProgramResource($program),
            'message' => 'تم إنشاء البرنامج بنجاح',
        ], 201);
    }

    public function update(UpdateProgramRequest $request, int $id): JsonResponse
    {
        $program = Program::findOrFail($id);
        $updated = $this->programService->updateProgram($program, $request->validated(), $request->ip());

        return response()->json([
            'data' => new ProgramResource($updated),
            'message' => 'تم تحديث بيانات البرنامج بنجاح',
        ]);
    }
}


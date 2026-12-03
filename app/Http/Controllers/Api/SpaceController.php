<?php

namespace App\Http\Controllers\Api;

use App\Enums\SpaceStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\CheckSpacesAvailabilityRequest;
use App\Http\Requests\CreateSpaceRequest;
use App\Http\Requests\UpdateSpaceRequest;
use App\Http\Requests\UpdateSpaceStatusRequest;
use App\Http\Resources\SpaceResource;
use App\Models\Space;
use App\Services\SpaceService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SpaceController extends Controller
{
    public function __construct(
        protected SpaceService $spaceService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $spaces = $this->spaceService->listSpaces($request->only(['type_id', 'status', 'service_id']));

        return response()->json([
            'data' => SpaceResource::collection($spaces),
        ]);
    }

    public function show(int $id): JsonResponse
    {
        $space = Space::with(['type', 'service'])->findOrFail($id);

        return response()->json([
            'data' => new SpaceResource($space),
        ]);
    }

    public function store(CreateSpaceRequest $request): JsonResponse
    {
        $space = $this->spaceService->createSpace($request->validated(), $request->ip());

        return response()->json([
            'data' => new SpaceResource($space->load(['type', 'service'])),
            'message' => 'تم إنشاء المساحة بنجاح',
        ], 201);
    }

    public function update(UpdateSpaceRequest $request, int $id): JsonResponse
    {
        $space = Space::findOrFail($id);
        $updated = $this->spaceService->updateSpace($space, $request->validated(), $request->ip());

        return response()->json([
            'data' => new SpaceResource($updated->load(['type', 'service'])),
            'message' => 'تم تحديث المساحة بنجاح',
        ]);
    }

    public function updateStatus(UpdateSpaceStatusRequest $request, int $id): JsonResponse
    {
        $space = Space::findOrFail($id);
        $status = SpaceStatus::from($request->validated('status'));
        $updated = $this->spaceService->updateStatus($space, $status, $request->ip());

        return response()->json([
            'data' => new SpaceResource($updated->load(['type', 'service'])),
            'message' => 'تم تحديث حالة المساحة بنجاح',
        ]);
    }

    public function availability(CheckSpacesAvailabilityRequest $request): JsonResponse
    {
        $startAt = Carbon::parse($request->validated('start_at'));
        $endAt = Carbon::parse($request->validated('end_at'));
        $seats = (int) ($request->validated('seats') ?? 1);
        $typeId = $request->validated('type_id') ? (int) $request->validated('type_id') : null;

        $result = $this->spaceService->getAvailability($startAt, $endAt, $seats, $typeId);

        return response()->json([
            'data' => [
                'available' => array_map(function ($item) {
                    return [
                        'space' => new SpaceResource($item['space']),
                        'available_seats' => $item['available_seats'],
                    ];
                }, $result['available']),
                'unavailable' => array_map(function ($item) {
                    return [
                        'space' => new SpaceResource($item['space']),
                        'reason' => $item['reason'],
                        'conflicts' => $item['conflicts'],
                    ];
                }, $result['unavailable']),
            ],
        ]);
    }
}


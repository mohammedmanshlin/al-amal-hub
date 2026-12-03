<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\CreateSpaceTypeRequest;
use App\Http\Requests\UpdateSpaceTypeRequest;
use App\Http\Resources\SpaceTypeResource;
use App\Models\SpaceType;
use App\Services\SpaceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SpaceTypeController extends Controller
{
    public function __construct(
        protected SpaceService $spaceService
    ) {}

    public function index(): JsonResponse
    {
        $types = $this->spaceService->listTypes();

        return response()->json([
            'data' => SpaceTypeResource::collection($types),
        ]);
    }

    public function show(int $id): JsonResponse
    {
        $type = SpaceType::with('spaces')->findOrFail($id);

        return response()->json([
            'data' => new SpaceTypeResource($type),
        ]);
    }

    public function store(CreateSpaceTypeRequest $request): JsonResponse
    {
        $type = $this->spaceService->createType($request->validated(), $request->ip());

        return response()->json([
            'data' => new SpaceTypeResource($type),
            'message' => 'تم إنشاء نوع المساحة بنجاح',
        ], 201);
    }

    public function update(UpdateSpaceTypeRequest $request, int $id): JsonResponse
    {
        $type = SpaceType::findOrFail($id);
        $updated = $this->spaceService->updateType($type, $request->validated(), $request->ip());

        return response()->json([
            'data' => new SpaceTypeResource($updated),
            'message' => 'تم تحديث نوع المساحة بنجاح',
        ]);
    }
}


<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\User\CreateUserRequest;
use App\Http\Requests\User\ResetPasswordRequest;
use App\Http\Requests\User\UpdateUserRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\UserService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserController extends Controller
{
    public function __construct(
        protected UserService $userService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $users = $this->userService->list(
            $request->only(['search', 'is_active', 'role_id']),
            (int) $request->input('per_page', 15)
        );

        return UserResource::collection($users)->response();
    }

    public function store(CreateUserRequest $request): JsonResponse
    {
        $user = $this->userService->create($request->validated(), $request->ip());

        return (new UserResource($user->load('role')))
            ->response()
            ->setStatusCode(201);
    }

    public function show(int $id): JsonResponse
    {
        $user = User::with('role')->findOrFail($id);

        return (new UserResource($user))->response();
    }

    public function update(UpdateUserRequest $request, int $id): JsonResponse
    {
        $user = User::findOrFail($id);
        $updated = $this->userService->update($user, $request->validated(), $request->ip());

        return (new UserResource($updated->load('role')))->response();
    }

    public function deactivate(Request $request, int $id): JsonResponse
    {
        $user = User::findOrFail($id);
        $deactivated = $this->userService->deactivate($user, $request->ip());

        return response()->json([
            'message' => 'تم تعطيل المستخدم بنجاح',
            'data' => new UserResource($deactivated),
        ]);
    }

    public function activate(Request $request, int $id): JsonResponse
    {
        $user = User::findOrFail($id);
        $activated = $this->userService->activate($user, $request->ip());

        return response()->json([
            'message' => 'تم تفعيل المستخدم بنجاح',
            'data' => new UserResource($activated),
        ]);
    }

    public function resetPassword(ResetPasswordRequest $request, int $id): JsonResponse
    {
        $user = User::findOrFail($id);
        $this->userService->resetPassword($user, $request->input('password'), $request->ip());

        return response()->json([
            'message' => 'تم إعادة تعيين كلمة المرور بنجاح',
        ]);
    }
}


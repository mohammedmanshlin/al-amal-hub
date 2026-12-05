<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Permission;
use App\Models\Role;
use App\Services\RoleService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RoleController extends Controller
{
    public function __construct(
        protected RoleService $roleService
    ) {}

    public function index(): JsonResponse
    {
        return response()->json([
            'data' => $this->roleService->list(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:60|unique:roles,name',
            'description' => 'nullable|string|max:255',
        ]);

        $role = $this->roleService->create($validated, $request->ip());

        return response()->json([
            'data' => $role,
        ], 201);
    }

    public function show(int $id): JsonResponse
    {
        $role = Role::with('permissions')->findOrFail($id);

        return response()->json([
            'data' => $role,
        ]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $role = Role::findOrFail($id);

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:60|unique:roles,name,' . $id,
            'description' => 'nullable|string|max:255',
        ]);

        $updated = $this->roleService->update($role, $validated, $request->ip());

        return response()->json([
            'data' => $updated,
        ]);
    }

    public function updatePermissions(Request $request, int $id): JsonResponse
    {
        $role = Role::findOrFail($id);

        $validated = $request->validate([
            'permissions' => 'required|array',
            'permissions.*' => 'exists:permissions,id',
        ]);

        $updated = $this->roleService->updatePermissions($role, $validated['permissions'], $request->ip());

        return response()->json([
            'message' => 'تم تحديث صلاحيات الدور بنجاح',
            'data' => $updated,
        ]);
    }

    public function permissions(): JsonResponse
    {
        return response()->json([
            'data' => Permission::all(),
        ]);
    }
}


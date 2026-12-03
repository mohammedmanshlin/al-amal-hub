<?php

namespace App\Services;

use App\Exceptions\BusinessRuleException;
use App\Models\Permission;
use App\Models\Role;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

class RoleService
{
    public function list(): Collection
    {
        return Role::with('permissions')->get();
    }

    public function create(array $data, ?string $ipAddress = null): Role
    {
        return DB::transaction(function () use ($data, $ipAddress) {
            $role = Role::create([
                'name' => $data['name'],
                'description' => $data['description'] ?? null,
                'is_system' => false,
            ]);

            AuditLogger::log(
                action: 'ROLE_CREATED',
                entityType: 'Role',
                entityId: $role->id,
                newValues: ['name' => $role->name],
                reason: 'إنشاء دور جديد',
                ipAddress: $ipAddress
            );

            return $role;
        });
    }

    public function update(Role $role, array $data, ?string $ipAddress = null): Role
    {
        return DB::transaction(function () use ($role, $data, $ipAddress) {
            $old = $role->only(['name', 'description']);

            $role->update([
                'name' => $data['name'] ?? $role->name,
                'description' => array_key_exists('description', $data) ? $data['description'] : $role->description,
            ]);

            AuditLogger::log(
                action: 'ROLE_UPDATED',
                entityType: 'Role',
                entityId: $role->id,
                oldValues: $old,
                newValues: $role->only(['name', 'description']),
                reason: 'تحديث بيانات الدور',
                ipAddress: $ipAddress
            );

            return $role;
        });
    }

    public function updatePermissions(Role $role, array $permissionIds, ?string $ipAddress = null): Role
    {
        return DB::transaction(function () use ($role, $permissionIds, $ipAddress) {
            $oldPermissions = $role->permissions()->pluck('code')->toArray();

            // R4: role_permissions join rows deletion allowed here
            $role->permissions()->sync($permissionIds);

            $newPermissions = $role->permissions()->pluck('code')->toArray();

            AuditLogger::log(
                action: 'ROLE_PERMISSIONS_UPDATED',
                entityType: 'Role',
                entityId: $role->id,
                oldValues: ['permissions' => $oldPermissions],
                newValues: ['permissions' => $newPermissions],
                reason: 'تحديث صلاحيات الدور',
                ipAddress: $ipAddress
            );

            return $role->load('permissions');
        });
    }
}


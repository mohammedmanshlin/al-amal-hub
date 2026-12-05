<?php

namespace App\Services;

use App\Exceptions\BusinessRuleException;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class UserService
{
    public function list(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        $perPage = min(max($perPage, 1), 100);
        $query = User::with('role');

        if (! empty($filters['search'])) {
            $s = '%' . $filters['search'] . '%';
            $query->where(function ($q) use ($s) {
                $q->where('full_name', 'like', $s)
                    ->orWhere('username', 'like', $s)
                    ->orWhere('email', 'like', $s)
                    ->orWhere('phone', 'like', $s);
            });
        }

        if (isset($filters['is_active'])) {
            $query->where('is_active', filter_var($filters['is_active'], FILTER_VALIDATE_BOOLEAN));
        }

        if (! empty($filters['role_id'])) {
            $query->where('role_id', $filters['role_id']);
        }

        return $query->orderBy('id', 'desc')->paginate($perPage);
    }

    public function create(array $data, ?string $ipAddress = null): User
    {
        return DB::transaction(function () use ($data, $ipAddress) {
            $user = User::create([
                'full_name' => $data['full_name'],
                'job_title' => $data['job_title'] ?? null,
                'phone' => $data['phone'] ?? null,
                'email' => $data['email'],
                'username' => $data['username'],
                'password_hash' => Hash::make($data['password']),
                'role_id' => $data['role_id'],
                'is_active' => $data['is_active'] ?? true,
                'failed_login_attempts' => 0,
            ]);

            AuditLogger::log(
                action: 'USER_CREATED',
                entityType: 'User',
                entityId: $user->id,
                newValues: [
                    'username' => $user->username,
                    'email' => $user->email,
                    'role_id' => $user->role_id,
                ],
                reason: 'إنشاء حساب مستخدم جديد',
                ipAddress: $ipAddress
            );

            return $user;
        });
    }

    public function update(User $user, array $data, ?string $ipAddress = null): User
    {
        return DB::transaction(function () use ($user, $data, $ipAddress) {
            $oldValues = $user->only(['full_name', 'job_title', 'phone', 'email', 'username', 'role_id']);

            $user->update([
                'full_name' => $data['full_name'] ?? $user->full_name,
                'job_title' => array_key_exists('job_title', $data) ? $data['job_title'] : $user->job_title,
                'phone' => array_key_exists('phone', $data) ? $data['phone'] : $user->phone,
                'email' => $data['email'] ?? $user->email,
                'username' => $data['username'] ?? $user->username,
                'role_id' => $data['role_id'] ?? $user->role_id,
            ]);

            AuditLogger::log(
                action: 'USER_UPDATED',
                entityType: 'User',
                entityId: $user->id,
                oldValues: $oldValues,
                newValues: $user->only(['full_name', 'job_title', 'phone', 'email', 'username', 'role_id']),
                reason: 'تحديث بيانات المستخدم',
                ipAddress: $ipAddress
            );

            return $user;
        });
    }

    public function deactivate(User $user, ?string $ipAddress = null): User
    {
        return DB::transaction(function () use ($user, $ipAddress) {
            $user->is_active = false;
            $user->save();
            $user->tokens()->delete(); // revoke active tokens

            AuditLogger::log(
                action: 'USER_DEACTIVATED',
                entityType: 'User',
                entityId: $user->id,
                newValues: ['is_active' => false],
                reason: 'تعطيل حساب المستخدم',
                ipAddress: $ipAddress
            );

            return $user;
        });
    }

    public function activate(User $user, ?string $ipAddress = null): User
    {
        return DB::transaction(function () use ($user, $ipAddress) {
            $user->is_active = true;
            $user->save();

            AuditLogger::log(
                action: 'USER_ACTIVATED',
                entityType: 'User',
                entityId: $user->id,
                newValues: ['is_active' => true],
                reason: 'تفعيل حساب المستخدم',
                ipAddress: $ipAddress
            );

            return $user;
        });
    }

    public function resetPassword(User $user, string $newPassword, ?string $ipAddress = null): void
    {
        DB::transaction(function () use ($user, $newPassword, $ipAddress) {
            $user->password_hash = Hash::make($newPassword);
            $user->failed_login_attempts = 0;
            $user->locked_until = null;
            $user->save();
            $user->tokens()->delete(); // D14: admin reset-password revokes that user's tokens

            AuditLogger::log(
                action: 'USER_PASSWORD_RESET',
                entityType: 'User',
                entityId: $user->id,
                reason: 'إعادة تعيين كلمة المرور من قبل المسؤول',
                ipAddress: $ipAddress
            );
        });
    }
}


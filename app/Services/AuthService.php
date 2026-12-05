<?php

namespace App\Services;

use App\Exceptions\BusinessRuleException;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class AuthService
{
    public function login(string $username, string $password, ?string $ipAddress = null): array
    {
        $user = User::where('username', $username)->first();

        if (! $user) {
            AuditLogger::log(
                action: 'LOGIN_FAILED',
                entityType: 'User',
                oldValues: ['username' => $username],
                reason: 'اسم المستخدم غير موجود',
                userId: null,
                ipAddress: $ipAddress
            );

            throw new BusinessRuleException('بيانات الاعتماد غير صحيحة', 'INVALID_CREDENTIALS', 422);
        }

        if (! $user->is_active) {
            AuditLogger::log(
                action: 'LOGIN_FAILED',
                entityType: 'User',
                entityId: $user->id,
                reason: 'الحساب معطل',
                userId: $user->id,
                ipAddress: $ipAddress
            );

            throw new BusinessRuleException('الحساب معطل، يرجى مراجعة مدير النظام', 'USER_DEACTIVATED', 422);
        }

        if ($user->locked_until && $user->locked_until->isFuture()) {
            AuditLogger::log(
                action: 'LOGIN_LOCKED',
                entityType: 'User',
                entityId: $user->id,
                reason: 'محاولة تسجيل دخول وحساب مقفل مؤقتاً',
                userId: $user->id,
                ipAddress: $ipAddress
            );

            throw new BusinessRuleException('تم قفل الحساب مؤقتاً بسبب تكرار المحاولات الفاشلة، يرجى المحاولة لاحقاً', 'ACCOUNT_LOCKED', 423);
        }

        if (! Hash::check($password, $user->password_hash)) {
            $user->increment('failed_login_attempts');

            if ($user->failed_login_attempts >= 5) {
                $user->locked_until = now()->addMinutes(15);
                $user->save();

                AuditLogger::log(
                    action: 'ACCOUNT_LOCKED',
                    entityType: 'User',
                    entityId: $user->id,
                    newValues: ['locked_until' => $user->locked_until->toDateTimeString()],
                    reason: 'قفل الحساب بعد 5 محاولات فاشلة',
                    userId: $user->id,
                    ipAddress: $ipAddress
                );

                throw new BusinessRuleException('تم قفل الحساب مؤقتاً لمدة 15 دقيقة بسبب تجاوز الحد الأقصى لمحاولات الدخول الفاشلة', 'ACCOUNT_LOCKED', 423);
            }

            AuditLogger::log(
                action: 'LOGIN_FAILED',
                entityType: 'User',
                entityId: $user->id,
                reason: 'كلمة المرور غير صحيحة',
                userId: $user->id,
                ipAddress: $ipAddress
            );

            throw new BusinessRuleException('بيانات الاعتماد غير صحيحة', 'INVALID_CREDENTIALS', 422);
        }

        // Login successful
        $user->failed_login_attempts = 0;
        $user->locked_until = null;
        $user->last_login_at = now();
        $user->save();

        $token = $user->createToken('auth-token')->plainTextToken;

        AuditLogger::log(
            action: 'LOGIN_SUCCESS',
            entityType: 'User',
            entityId: $user->id,
            reason: 'تسجيل دخول ناجح',
            userId: $user->id,
            ipAddress: $ipAddress
        );

        return [
            'token' => $token,
            'user' => $user,
        ];
    }

    public function changePassword(User $user, string $currentPassword, string $newPassword, ?string $ipAddress = null): void
    {
        if (! Hash::check($currentPassword, $user->password_hash)) {
            throw new BusinessRuleException('كلمة المرور الحالية غير صحيحة', 'INVALID_CURRENT_PASSWORD', 422);
        }

        $user->password_hash = Hash::make($newPassword);
        $user->save();

        AuditLogger::log(
            action: 'CHANGE_PASSWORD',
            entityType: 'User',
            entityId: $user->id,
            reason: 'تغيير كلمة المرور من قبل المستخدم',
            userId: $user->id,
            ipAddress: $ipAddress
        );
    }
}


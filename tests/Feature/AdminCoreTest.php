<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Role;
use App\Models\SystemSetting;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminCoreTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    /**
     * AC-013: منع المستخدم غير المخوّل من تنفيذ عملية محمية.
     */
    public function test_ac_013_unauthorized_user_is_forbidden_from_protected_operations(): void
    {
        $opsRole = Role::where('name', 'OPERATIONS')->first();

        $opsUser = User::factory()->create([
            'role_id' => $opsRole->id,
            'is_active' => true,
        ]);

        Sanctum::actingAs($opsUser);

        // OPERATIONS does not have users.view permission
        $response = $this->getJson('/api/v1/users');

        $response->assertStatus(403);
        $response->assertJson([
            'code' => 'FORBIDDEN',
        ]);

        // OPERATIONS does not have settings.manage permission
        $settingsResponse = $this->putJson('/api/v1/settings', [
            'settings' => ['tax_rate' => '15'],
        ]);

        $settingsResponse->assertStatus(403);
        $settingsResponse->assertJson([
            'code' => 'FORBIDDEN',
        ]);

        // Unauthenticated request should return 401
        auth('sanctum')->forgetUser();
        $unauthResponse = $this->getJson('/api/v1/users');
        $unauthResponse->assertStatus(401);
    }

    /**
     * AC-014: تعطيل حساب مستخدم دون حذف سجلاته التاريخية.
     */
    public function test_ac_014_deactivate_user_keeps_historical_records_and_prevents_login(): void
    {
        $admin = User::where('username', 'admin')->first();
        Sanctum::actingAs($admin);

        $opsRole = Role::where('name', 'OPERATIONS')->first();
        $user = User::factory()->create([
            'username' => 'test_worker',
            'password_hash' => Hash::make('password123'),
            'role_id' => $opsRole->id,
            'is_active' => true,
        ]);

        // Create an audit record created by this user
        AuditLog::create([
            'user_id' => $user->id,
            'action' => 'TEST_ACTION',
            'reason' => 'Initial test action',
        ]);

        // Deactivate the user
        $response = $this->postJson("/api/v1/users/{$user->id}/deactivate");
        $response->assertStatus(200);

        // Verify user is deactivated in database
        $user->refresh();
        $this->assertFalse($user->is_active);

        // Verify user row is NOT deleted
        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'is_active' => 0,
        ]);

        // Verify historical audit records are preserved
        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $user->id,
            'action' => 'TEST_ACTION',
        ]);

        // Verify deactivated user cannot log in
        auth('sanctum')->forgetUser();
        $loginResponse = $this->postJson('/api/v1/auth/login', [
            'username' => 'test_worker',
            'password' => 'password123',
        ]);

        $loginResponse->assertStatus(422);
        $loginResponse->assertJson([
            'code' => 'USER_DEACTIVATED',
        ]);
    }

    /**
     * AC-026: دخول المستخدم بحساب فردي، وإنهاء الجلسة بعد الخمول، وقفل مؤقت بعد 5 محاولات فاشلة، وتسجيل التدقيق.
     */
    public function test_ac_026_login_lockout_idle_timeout_and_audit_logging(): void
    {
        $user = User::factory()->create([
            'username' => 'unique_officer',
            'password_hash' => Hash::make('correct_password'),
            'is_active' => true,
            'failed_login_attempts' => 0,
        ]);

        // 1. Successful individual login
        $loginResponse = $this->postJson('/api/v1/auth/login', [
            'username' => 'unique_officer',
            'password' => 'correct_password',
        ]);

        $loginResponse->assertStatus(200);
        $loginResponse->assertJsonStructure([
            'token',
            'user' => ['id', 'username', 'email'],
        ]);

        // Verify successful login is logged in audit_logs
        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $user->id,
            'action' => 'LOGIN_SUCCESS',
        ]);

        // 2. Failed attempt with unknown username audited with user_id = null
        $unknownResponse = $this->postJson('/api/v1/auth/login', [
            'username' => 'non_existent_user',
            'password' => 'some_password',
        ]);

        $unknownResponse->assertStatus(422);
        $this->assertDatabaseHas('audit_logs', [
            'user_id' => null,
            'action' => 'LOGIN_FAILED',
            'reason' => 'اسم المستخدم غير موجود',
        ]);

        // 3. Failed attempt with wrong password increments failed attempts
        $wrongResponse = $this->postJson('/api/v1/auth/login', [
            'username' => 'unique_officer',
            'password' => 'wrong_pw',
        ]);
        $wrongResponse->assertStatus(422);

        $user->refresh();
        $this->assertEquals(1, $user->failed_login_attempts);

        // Simulate reaching 5 failed attempts (attempts 2, 3, 4, 5)
        for ($i = 2; $i <= 4; $i++) {
            $this->postJson('/api/v1/auth/login', [
                'username' => 'unique_officer',
                'password' => 'wrong_pw',
            ]);
        }

        // 5th failed attempt must trigger lockout (HTTP 423)
        $lockoutResponse = $this->postJson('/api/v1/auth/login', [
            'username' => 'unique_officer',
            'password' => 'wrong_pw',
        ]);

        $lockoutResponse->assertStatus(423);
        $lockoutResponse->assertJson([
            'code' => 'ACCOUNT_LOCKED',
        ]);

        $user->refresh();
        $this->assertEquals(5, $user->failed_login_attempts);
        $this->assertNotNull($user->locked_until);
        $this->assertTrue($user->locked_until->isFuture());

        // Verify lockout audit entry
        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $user->id,
            'action' => 'ACCOUNT_LOCKED',
        ]);

        // 4. Idle timeout test: token older than session_timeout_minutes is rejected
        $user->locked_until = null;
        $user->failed_login_attempts = 0;
        $user->save();

        // Create token for user
        $token = $user->createToken('idle-test')->plainTextToken;

        // Verify valid token works
        $meResponse = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/v1/auth/me');
        $meResponse->assertStatus(200);

        // Update token's last_used_at to 31 minutes ago (exceeding default 30 min timeout)
        $pat = \Laravel\Sanctum\PersonalAccessToken::findToken($token);
        $pat->last_used_at = now()->subMinutes(31);
        $pat->save();

        // Clear cached user on guard
        auth('sanctum')->forgetUser();
        auth()->forgetGuards();

        // Accessing endpoint with expired token must be rejected as unauthenticated (401)
        $expiredResponse = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/v1/auth/me');

        $expiredResponse->assertStatus(401);
    }
}

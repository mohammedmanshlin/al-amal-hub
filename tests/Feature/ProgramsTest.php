<?php

namespace Tests\Feature;

use App\Enums\BookingSource;
use App\Enums\BookingStatus;
use App\Enums\ProgramSessionStatus;
use App\Enums\ProgramStatus;
use App\Enums\ProgramType;
use App\Enums\RegistrationStatus;
use App\Enums\SpaceStatus;
use App\Models\Customer;
use App\Models\Program;
use App\Models\ProgramRegistration;
use App\Models\ProgramSession;
use App\Models\Space;
use App\Models\SpaceType;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProgramsTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;
    protected Customer $customer1;
    protected Customer $customer2;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        $this->admin = User::where('username', 'admin')->first();
        Sanctum::actingAs($this->admin);

        $this->customer1 = Customer::create([
            'customer_code' => 'CUS-000001',
            'customer_type' => 'INDIVIDUAL',
            'full_name' => 'ياسر الغامدي',
            'phone' => '0511111111',
            'is_active' => true,
            'created_by' => $this->admin->id,
        ]);

        $this->customer2 = Customer::create([
            'customer_code' => 'CUS-000002',
            'customer_type' => 'INDIVIDUAL',
            'full_name' => 'فيصل الشهري',
            'phone' => '0522222222',
            'is_active' => true,
            'created_by' => $this->admin->id,
        ]);
    }

    /**
     * AC-011: إنشاء برنامج وتسجيل المشاركين واستعراض التسجيلات.
     */
    public function test_ac_011_program_creation_and_registration(): void
    {
        // 1. Create Program
        $progRes = $this->postJson('/api/v1/programs', [
            'title' => 'مخيم ريادة الأعمال والابتكار',
            'program_type' => 'WORKSHOP',
            'description' => 'مخيم تدريبي مكثف لرواد الأعمال',
            'start_date' => '2026-09-01',
            'end_date' => '2026-09-15',
            'capacity' => 20,
            'fee' => 500.00,
            'status' => 'OPEN',
        ]);
        $progRes->assertStatus(201);
        $progId = $progRes->json('data.id');

        // 2. Register participant
        $regRes = $this->postJson("/api/v1/programs/{$progId}/registrations", [
            'customer_id' => $this->customer1->id,
        ]);
        $regRes->assertStatus(201);
        $this->assertEquals('PENDING', $regRes->json('data.status'));
        $this->assertEquals('500.00', $regRes->json('data.fee_amount'));

        // 3. Browse registrations
        $listRes = $this->getJson("/api/v1/programs/{$progId}/registrations");
        $listRes->assertStatus(200);
        $this->assertCount(1, $listRes->json('data'));
        $this->assertEquals($this->customer1->id, $listRes->json('data.0.customer_id'));
    }

    /**
     * AC-012: عدم اعتبار التسجيل حضوراً؛ وتسجيل الحضور لكل جلسة.
     */
    public function test_ac_012_registration_is_not_attendance_and_record_attendance(): void
    {
        $program = Program::create([
            'title' => 'دورة إدارة المشاريع الاحترافية',
            'program_type' => ProgramType::COURSE,
            'start_date' => '2026-09-01',
            'end_date' => '2026-09-10',
            'capacity' => 10,
            'fee' => '0.00',
            'status' => ProgramStatus::OPEN,
            'created_by' => $this->admin->id,
        ]);

        // Register and confirm two participants
        $reg1 = ProgramRegistration::create([
            'program_id' => $program->id,
            'customer_id' => $this->customer1->id,
            'status' => RegistrationStatus::CONFIRMED,
            'fee_amount' => '0.00',
            'registered_at' => now(),
            'created_by' => $this->admin->id,
        ]);

        $reg2 = ProgramRegistration::create([
            'program_id' => $program->id,
            'customer_id' => $this->customer2->id,
            'status' => RegistrationStatus::CONFIRMED,
            'fee_amount' => '0.00',
            'registered_at' => now(),
            'created_by' => $this->admin->id,
        ]);

        // Create session
        $session = ProgramSession::create([
            'program_id' => $program->id,
            'title' => 'الجلسة الافتتاحية',
            'start_at' => '2026-09-01 18:00:00',
            'end_at' => '2026-09-01 20:00:00',
            'status' => ProgramSessionStatus::ACTIVE,
        ]);

        // Registration is NOT attendance: initially attendance list is empty
        $initialAttendance = $this->getJson("/api/v1/program-sessions/{$session->id}/attendance");
        $initialAttendance->assertStatus(200);
        $this->assertCount(0, $initialAttendance->json('data'));

        // Record attendance: Customer 1 attended, Customer 2 absent
        $recordRes = $this->postJson("/api/v1/program-sessions/{$session->id}/attendance", [
            'records' => [
                ['registration_id' => $reg1->id, 'attended' => true],
                ['registration_id' => $reg2->id, 'attended' => false],
            ],
        ]);
        $recordRes->assertStatus(200);
        $this->assertCount(2, $recordRes->json('data'));

        // Check attendance state
        $this->assertDatabaseHas('session_attendance', [
            'session_id' => $session->id,
            'registration_id' => $reg1->id,
            'attended' => 1,
        ]);
        $this->assertDatabaseHas('session_attendance', [
            'session_id' => $session->id,
            'registration_id' => $reg2->id,
            'attended' => 0,
        ]);
    }

    /**
     * AC-025:
     * - تحويل التسجيل إلى WAITLISTED عند اكتمال السعة
     * - ونقله يدوياً إلى CONFIRMED عند توفر مقعد
     * - وإنشاء حجز مؤكد لجلسة مرتبطة بقاعة ورفض ربط جلسة بقاعة محجوزة في الوقت نفسه
     * - وإلغاء جلسة بسبب فتتحول إلى CANCELLED ويُلغى حجزها المولد تلقائياً مع أثر تدقيق
     * - ورفض إلغاء جلسة لها سجلات حضور
     * - ورفض تعديل جلسة ملغاة أو تسجيل حضور عليها
     * - وغياب أي مسار حذف للجلسات.
     */
    public function test_ac_025_capacity_waitlist_session_booking_and_cancellation(): void
    {
        $trainingType = SpaceType::where('name', 'قاعة تدريب')->first();
        $room = Space::create([
            'code' => 'HALL-A',
            'name' => 'قاعة التدريب أ',
            'type_id' => $trainingType->id,
            'capacity' => 15,
            'status' => SpaceStatus::ACTIVE,
        ]);

        // 1. Program with capacity = 1
        $program = Program::create([
            'title' => 'برنامج مقعد واحد',
            'program_type' => ProgramType::WORKSHOP,
            'start_date' => '2026-10-01',
            'end_date' => '2026-10-05',
            'capacity' => 1,
            'fee' => '100.00',
            'status' => ProgramStatus::OPEN,
            'created_by' => $this->admin->id,
        ]);

        // Customer 1 registers and confirms -> becomes CONFIRMED
        $reg1 = $this->postJson("/api/v1/programs/{$program->id}/registrations", [
            'customer_id' => $this->customer1->id,
        ])->json('data');

        $conf1 = $this->postJson("/api/v1/program-registrations/{$reg1['id']}/confirm");
        $conf1->assertStatus(200);
        $this->assertEquals('CONFIRMED', $conf1->json('data.status'));

        // Customer 2 registers and confirms -> because capacity (1) is full, automatically WAITLISTED (HTTP 200)
        $reg2 = $this->postJson("/api/v1/programs/{$program->id}/registrations", [
            'customer_id' => $this->customer2->id,
        ])->json('data');

        $conf2 = $this->postJson("/api/v1/program-registrations/{$reg2['id']}/confirm");
        $conf2->assertStatus(200);
        $this->assertEquals('WAITLISTED', $conf2->json('data.status'));

        // Promoting Customer 2 fails while capacity is still full
        $promoteFail = $this->postJson("/api/v1/program-registrations/{$reg2['id']}/promote");
        $promoteFail->assertStatus(422);
        $promoteFail->assertJsonFragment(['code' => 'CAPACITY_FULL']);

        // Customer 1 cancels registration -> seat opens
        $this->postJson("/api/v1/program-registrations/{$reg1['id']}/cancel", [
            'reason' => 'اعتذار عن الحضور لظرف طارئ',
        ])->assertStatus(200);

        // Now Customer 2 is manually promoted to CONFIRMED!
        $promoteSuccess = $this->postJson("/api/v1/program-registrations/{$reg2['id']}/promote");
        $promoteSuccess->assertStatus(200);
        $this->assertEquals('CONFIRMED', $promoteSuccess->json('data.status'));

        // 2. Session with linked space -> generates CONFIRMED booking (D6)
        $sessionRes = $this->postJson("/api/v1/programs/{$program->id}/sessions", [
            'title' => 'جلسة القاعة أ',
            'start_at' => '2026-10-02 09:00:00',
            'end_at' => '2026-10-02 12:00:00',
            'space_id' => $room->id,
        ]);
        $sessionRes->assertStatus(201);
        $sessionId = $sessionRes->json('data.id');

        $this->assertDatabaseHas('bookings', [
            'program_session_id' => $sessionId,
            'space_id' => $room->id,
            'source' => 'PROGRAM',
            'status' => 'CONFIRMED',
            'start_at' => '2026-10-02 09:00:00',
            'end_at' => '2026-10-02 12:00:00',
        ]);

        // Attempting to create another session on same room in overlapping time must fail with 409
        $conflictSession = $this->postJson("/api/v1/programs/{$program->id}/sessions", [
            'title' => 'جلسة متضاربة',
            'start_at' => '2026-10-02 10:00:00',
            'end_at' => '2026-10-02 13:00:00',
            'space_id' => $room->id,
        ]);
        $conflictSession->assertStatus(409);
        $conflictSession->assertJsonFragment(['code' => 'BOOKING_CONFLICT']);

        // 3. Cancel session: turns to CANCELLED, cancels generated booking, writes audit log (D1)
        $cancelSessionRes = $this->postJson("/api/v1/program-sessions/{$sessionId}/cancel", [
            'reason' => 'تأجيل الجلسة بطلب من المدرب',
        ]);
        $cancelSessionRes->assertStatus(200);
        $this->assertEquals('CANCELLED', $cancelSessionRes->json('data.status'));

        // Generated booking is CANCELLED
        $this->assertDatabaseHas('bookings', [
            'program_session_id' => $sessionId,
            'status' => 'CANCELLED',
        ]);

        // 4. CANCELLED session cannot be edited (422)
        $editCancelled = $this->putJson("/api/v1/program-sessions/{$sessionId}", [
            'title' => 'محاولة تعديل عنوان الجلسة الملغاة',
        ]);
        $editCancelled->assertStatus(422);
        $editCancelled->assertJsonFragment(['code' => 'SESSION_CANCELLED']);

        // CANCELLED session cannot receive attendance (422)
        $attendCancelled = $this->postJson("/api/v1/program-sessions/{$sessionId}/attendance", [
            'records' => [
                ['registration_id' => $reg2['id'], 'attended' => true],
            ],
        ]);
        $attendCancelled->assertStatus(422);
        $attendCancelled->assertJsonFragment(['code' => 'SESSION_CANCELLED']);

        // 5. Session with attendance records cannot be cancelled
        $session2 = $this->postJson("/api/v1/programs/{$program->id}/sessions", [
            'title' => 'جلسة ثانية للحضور',
            'start_at' => '2026-10-03 09:00:00',
            'end_at' => '2026-10-03 12:00:00',
        ])->json('data');

        $this->postJson("/api/v1/program-sessions/{$session2['id']}/attendance", [
            'records' => [
                ['registration_id' => $reg2['id'], 'attended' => true],
            ],
        ])->assertStatus(200);

        $cancelSessionWithAttendance = $this->postJson("/api/v1/program-sessions/{$session2['id']}/cancel", [
            'reason' => 'محاولة إلغاء جلسة بعد تسجيل الحضور',
        ]);
        $cancelSessionWithAttendance->assertStatus(422);
        $cancelSessionWithAttendance->assertJsonFragment(['code' => 'SESSION_HAS_ATTENDANCE']);

        // 6. Verify absence of any DELETE route for program-sessions
        $deleteRes = $this->deleteJson("/api/v1/program-sessions/{$session2['id']}");
        $this->assertTrue(in_array($deleteRes->status(), [404, 405], true), 'No DELETE route should exist for sessions');
    }
}


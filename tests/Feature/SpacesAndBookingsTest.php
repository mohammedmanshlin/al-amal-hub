<?php

namespace Tests\Feature;

use App\Enums\BookingStatus;
use App\Enums\BookingType;
use App\Enums\SpaceBookingMode;
use App\Enums\SpaceStatus;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Space;
use App\Models\SpaceType;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SpacesAndBookingsTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        $this->admin = User::where('username', 'admin')->first();
        Sanctum::actingAs($this->admin);
    }

    /**
     * AC-005 (Space part): تسجيل المكاتب الخاصة والمشتركة وقاعات التدريب والاجتماعات،
     * بنوع وسعة، وإضافة نوع مرفق جديد دون تعديل الكود.
     */
    public function test_ac_005_space_registration_and_dynamic_space_type(): void
    {
        // 1. Add new facility type dynamically without code changes
        $newTypeResponse = $this->postJson('/api/v1/space-types', [
            'name' => 'كبسولة عمل هادئة',
            'booking_mode' => 'EXCLUSIVE',
            'is_active' => true,
        ]);

        $newTypeResponse->assertStatus(201);
        $newTypeId = $newTypeResponse->json('data.id');
        $this->assertDatabaseHas('space_types', ['name' => 'كبسولة عمل هادئة']);

        // 2. Register spaces of different types with capacity
        $officeType = SpaceType::where('name', 'مكتب خاص')->first();
        $sharedType = SpaceType::where('name', 'مساحة مشتركة')->first();
        $meetingType = SpaceType::where('name', 'قاعة اجتماعات')->first();
        $trainingType = SpaceType::where('name', 'قاعة تدريب')->first();

        // Private Office (EXCLUSIVE, cap 1)
        $officeResponse = $this->postJson('/api/v1/spaces', [
            'code' => 'OFF-101',
            'name' => 'مكتب تنفيذي 101',
            'type_id' => $officeType->id,
            'capacity' => 1,
            'status' => 'ACTIVE',
        ]);
        $officeResponse->assertStatus(201);

        // Shared Desk (PER_SEAT, cap 10)
        $sharedResponse = $this->postJson('/api/v1/spaces', [
            'code' => 'DSK-AREA-A',
            'name' => 'صالة العمل المشترك أ',
            'type_id' => $sharedType->id,
            'capacity' => 10,
            'status' => 'ACTIVE',
        ]);
        $sharedResponse->assertStatus(201);

        // Meeting Room (EXCLUSIVE, cap 6)
        $meetingResponse = $this->postJson('/api/v1/spaces', [
            'code' => 'MTG-01',
            'name' => 'قاعة اجتماعات الفيروز',
            'type_id' => $meetingType->id,
            'capacity' => 6,
            'status' => 'ACTIVE',
        ]);
        $meetingResponse->assertStatus(201);

        // Training Room (EXCLUSIVE, cap 20)
        $trainingResponse = $this->postJson('/api/v1/spaces', [
            'code' => 'TRN-01',
            'name' => 'قاعة تدريب الأمل',
            'type_id' => $trainingType->id,
            'capacity' => 20,
            'status' => 'ACTIVE',
        ]);
        $trainingResponse->assertStatus(201);

        // Custom pod
        $podResponse = $this->postJson('/api/v1/spaces', [
            'code' => 'POD-01',
            'name' => 'كبسولة تركيز 1',
            'type_id' => $newTypeId,
            'capacity' => 1,
            'status' => 'ACTIVE',
        ]);
        $podResponse->assertStatus(201);

        // List spaces and verify counts
        $listResponse = $this->getJson('/api/v1/spaces');
        $listResponse->assertStatus(200);
        $this->assertCount(5, $listResponse->json('data'));
    }

    /**
     * AC-006: عرض نتيجة التحقق من التوفر وسبب التعارض؛
     * ومنع تأكيد حجز يتداخل مع حجز مؤكد للمساحة EXCLUSIVE نفسها؛
     * ورفض تعديل حجز مؤكد يسبب تعارضاً.
     */
    public function test_ac_006_availability_check_and_exclusive_conflict_and_update_conflict(): void
    {
        $meetingType = SpaceType::where('name', 'قاعة اجتماعات')->first();
        $space = Space::create([
            'code' => 'MTG-TEST',
            'name' => 'قاعة الندوات',
            'type_id' => $meetingType->id,
            'capacity' => 10,
            'status' => SpaceStatus::ACTIVE,
        ]);

        $customer = Customer::create([
            'customer_code' => 'CUS-000001',
            'customer_type' => 'INDIVIDUAL',
            'full_name' => 'سارة العتيبي',
            'phone' => '0501112233',
            'is_active' => true,
            'created_by' => $this->admin->id,
        ]);

        // 1. Check availability initially -> should be available
        $checkResponse = $this->getJson('/api/v1/bookings/check-availability?' . http_build_query([
            'space_id' => $space->id,
            'start_at' => '2026-12-01 10:00:00',
            'end_at' => '2026-12-01 12:00:00',
            'seats' => 1,
        ]));
        $checkResponse->assertStatus(200);
        $this->assertTrue($checkResponse->json('data.is_available'));

        // Also check general spaces availability endpoint (FR-053)
        $spacesAvail = $this->getJson('/api/v1/spaces/availability?' . http_build_query([
            'start_at' => '2026-12-01 10:00:00',
            'end_at' => '2026-12-01 12:00:00',
            'type_id' => $meetingType->id,
        ]));
        $spacesAvail->assertStatus(200);
        $this->assertNotEmpty($spacesAvail->json('data.available'));

        // 2. Create Booking A (10:00 - 12:00) and CONFIRM it
        $bookingA = $this->postJson('/api/v1/bookings', [
            'space_id' => $space->id,
            'customer_id' => $customer->id,
            'booking_type' => 'HOURLY',
            'start_at' => '2026-12-01 10:00:00',
            'end_at' => '2026-12-01 12:00:00',
            'seats' => 1,
        ]);
        $bookingA->assertStatus(201);
        $bookingAId = $bookingA->json('data.id');

        $confirmA = $this->postJson("/api/v1/bookings/{$bookingAId}/confirm");
        $confirmA->assertStatus(200);
        $this->assertEquals('CONFIRMED', $confirmA->json('data.status'));

        // Check availability now -> must be false with reason
        $checkAfter = $this->getJson('/api/v1/bookings/check-availability?' . http_build_query([
            'space_id' => $space->id,
            'start_at' => '2026-12-01 11:00:00',
            'end_at' => '2026-12-01 13:00:00',
            'seats' => 1,
        ]));
        $checkAfter->assertStatus(200);
        $this->assertFalse($checkAfter->json('data.is_available'));
        $this->assertNotEmpty($checkAfter->json('data.reason'));

        // 3. Create Booking B (11:00 - 13:00) overlapping Booking A
        $bookingB = $this->postJson('/api/v1/bookings', [
            'space_id' => $space->id,
            'customer_id' => $customer->id,
            'booking_type' => 'HOURLY',
            'start_at' => '2026-12-01 11:00:00',
            'end_at' => '2026-12-01 13:00:00',
            'seats' => 1,
        ]);
        $bookingB->assertStatus(201);
        $bookingBId = $bookingB->json('data.id');

        // Attempting to confirm Booking B must fail with 409
        $confirmB = $this->postJson("/api/v1/bookings/{$bookingBId}/confirm");
        $confirmB->assertStatus(409);
        $confirmB->assertJsonFragment(['code' => 'BOOKING_CONFLICT']);

        // 4. Create Booking C at non-overlapping time (14:00 - 16:00) and confirm it
        $bookingC = $this->postJson('/api/v1/bookings', [
            'space_id' => $space->id,
            'customer_id' => $customer->id,
            'booking_type' => 'HOURLY',
            'start_at' => '2026-12-01 14:00:00',
            'end_at' => '2026-12-01 16:00:00',
            'seats' => 1,
        ]);
        $bookingC->assertStatus(201);
        $bookingCId = $bookingC->json('data.id');

        $confirmC = $this->postJson("/api/v1/bookings/{$bookingCId}/confirm");
        $confirmC->assertStatus(200);

        // Attempt to update Booking C into conflicting time (11:00 - 13:00) -> must fail with 409
        $updateC = $this->putJson("/api/v1/bookings/{$bookingCId}", [
            'start_at' => '2026-12-01 11:00:00',
            'end_at' => '2026-12-01 13:00:00',
        ]);
        $updateC->assertStatus(409);
        $updateC->assertJsonFragment(['code' => 'BOOKING_CONFLICT']);
    }

    /**
     * AC-007: استعراض الحجوزات حسب المساحة والفترة والعميل والحالة والمصدر.
     */
    public function test_ac_007_browse_bookings_with_filters(): void
    {
        $sharedType = SpaceType::where('name', 'مساحة مشتركة')->first();
        $space1 = Space::create([
            'code' => 'SP-1',
            'name' => 'مساحة 1',
            'type_id' => $sharedType->id,
            'capacity' => 10,
            'status' => SpaceStatus::ACTIVE,
        ]);
        $space2 = Space::create([
            'code' => 'SP-2',
            'name' => 'مساحة 2',
            'type_id' => $sharedType->id,
            'capacity' => 10,
            'status' => SpaceStatus::ACTIVE,
        ]);

        $customer1 = Customer::create([
            'customer_code' => 'CUS-000001',
            'customer_type' => 'INDIVIDUAL',
            'full_name' => 'عميل 1',
            'phone' => '0500000001',
            'is_active' => true,
            'created_by' => $this->admin->id,
        ]);
        $customer2 = Customer::create([
            'customer_code' => 'CUS-000002',
            'customer_type' => 'INDIVIDUAL',
            'full_name' => 'عميل 2',
            'phone' => '0500000002',
            'is_active' => true,
            'created_by' => $this->admin->id,
        ]);

        // Create booking 1: Space 1, Customer 1, MANUAL, 2026-12-05
        $this->postJson('/api/v1/bookings', [
            'space_id' => $space1->id,
            'customer_id' => $customer1->id,
            'booking_type' => 'HOURLY',
            'start_at' => '2026-12-05 09:00:00',
            'end_at' => '2026-12-05 11:00:00',
            'seats' => 2,
        ]);

        // Create booking 2: Space 2, Customer 2, MANUAL, 2026-12-10
        $this->postJson('/api/v1/bookings', [
            'space_id' => $space2->id,
            'customer_id' => $customer2->id,
            'booking_type' => 'HOURLY',
            'start_at' => '2026-12-10 09:00:00',
            'end_at' => '2026-12-10 11:00:00',
            'seats' => 3,
        ]);

        // Filter by space_id
        $respSpace = $this->getJson("/api/v1/bookings?space_id={$space1->id}");
        $respSpace->assertStatus(200);
        $this->assertCount(1, $respSpace->json('data'));
        $this->assertEquals($space1->id, $respSpace->json('data.0.space_id'));

        // Filter by customer_id
        $respCust = $this->getJson("/api/v1/bookings?customer_id={$customer2->id}");
        $respCust->assertStatus(200);
        $this->assertCount(1, $respCust->json('data'));
        $this->assertEquals($customer2->id, $respCust->json('data.0.customer_id'));

        // Filter by date range (only 2026-12-05)
        $respDate = $this->getJson('/api/v1/bookings?from_date=2026-12-01&to_date=2026-12-07');
        $respDate->assertStatus(200);
        $this->assertCount(1, $respDate->json('data'));

        // Filter by status PENDING
        $respStatus = $this->getJson('/api/v1/bookings?status=PENDING');
        $respStatus->assertStatus(200);
        $this->assertCount(2, $respStatus->json('data'));

        // Filter by source MANUAL
        $respSource = $this->getJson('/api/v1/bookings?source=MANUAL');
        $respSource->assertStatus(200);
        $this->assertCount(2, $respSource->json('data'));
    }

    /**
     * AC-019 (Exact Scenario):
     * في مساحة PER_SEAT سعتها 10:
     * - قبول حجز مؤكد (6 مقاعد، 08:00-10:00)
     * - وحجز مؤكد (6 مقاعد، 10:00-12:00)
     * - وقبول حجز ثالث (4 مقاعد، 08:00-12:00) لأن أقصى تزامن 10
     * - ورفض حجز رابع (5 مقاعد، 09:00-11:00) لأن التزامن يبلغ 11.
     */
    public function test_ac_019_exact_per_seat_capacity_scenario(): void
    {
        $sharedType = SpaceType::where('name', 'مساحة مشتركة')->first();
        $this->assertEquals(SpaceBookingMode::PER_SEAT, $sharedType->booking_mode);

        $space = Space::create([
            'code' => 'COWORK-10',
            'name' => 'مساحة العمل المشترك 10',
            'type_id' => $sharedType->id,
            'capacity' => 10,
            'status' => SpaceStatus::ACTIVE,
        ]);

        $customer = Customer::create([
            'customer_code' => 'CUS-000001',
            'customer_type' => 'INDIVIDUAL',
            'full_name' => 'عبدالله خالد',
            'phone' => '0555555555',
            'is_active' => true,
            'created_by' => $this->admin->id,
        ]);

        // 1. Booking 1: 6 seats, 08:00-10:00 -> Accept & Confirm
        $res1 = $this->postJson('/api/v1/bookings', [
            'space_id' => $space->id,
            'customer_id' => $customer->id,
            'booking_type' => 'HOURLY',
            'start_at' => '2026-12-15 08:00:00',
            'end_at' => '2026-12-15 10:00:00',
            'seats' => 6,
        ]);
        $res1->assertStatus(201);
        $b1Id = $res1->json('data.id');

        $conf1 = $this->postJson("/api/v1/bookings/{$b1Id}/confirm");
        $conf1->assertStatus(200);
        $this->assertEquals(BookingStatus::CONFIRMED->value, $conf1->json('data.status'));

        // 2. Booking 2: 6 seats, 10:00-12:00 -> Accept & Confirm
        $res2 = $this->postJson('/api/v1/bookings', [
            'space_id' => $space->id,
            'customer_id' => $customer->id,
            'booking_type' => 'HOURLY',
            'start_at' => '2026-12-15 10:00:00',
            'end_at' => '2026-12-15 12:00:00',
            'seats' => 6,
        ]);
        $res2->assertStatus(201);
        $b2Id = $res2->json('data.id');

        $conf2 = $this->postJson("/api/v1/bookings/{$b2Id}/confirm");
        $conf2->assertStatus(200);
        $this->assertEquals(BookingStatus::CONFIRMED->value, $conf2->json('data.status'));

        // 3. Booking 3: 4 seats, 08:00-12:00 -> Accept & Confirm (max concurrency = 10)
        $res3 = $this->postJson('/api/v1/bookings', [
            'space_id' => $space->id,
            'customer_id' => $customer->id,
            'booking_type' => 'HOURLY',
            'start_at' => '2026-12-15 08:00:00',
            'end_at' => '2026-12-15 12:00:00',
            'seats' => 4,
        ]);
        $res3->assertStatus(201);
        $b3Id = $res3->json('data.id');

        $conf3 = $this->postJson("/api/v1/bookings/{$b3Id}/confirm");
        $conf3->assertStatus(200);
        $this->assertEquals(BookingStatus::CONFIRMED->value, $conf3->json('data.status'));

        // 4. Booking 4: 5 seats, 09:00-11:00 -> Must be rejected with 409 (concurrency = 15 between 09:00-10:00, and 15 between 10:00-11:00)
        $res4 = $this->postJson('/api/v1/bookings', [
            'space_id' => $space->id,
            'customer_id' => $customer->id,
            'booking_type' => 'HOURLY',
            'start_at' => '2026-12-15 09:00:00',
            'end_at' => '2026-12-15 11:00:00',
            'seats' => 5,
        ]);
        $res4->assertStatus(201);
        $b4Id = $res4->json('data.id');

        $conf4 = $this->postJson("/api/v1/bookings/{$b4Id}/confirm");
        $conf4->assertStatus(409);
        $conf4->assertJsonFragment(['code' => 'BOOKING_CONFLICT']);
    }

    /**
     * AC-021 (Booking part):
     * محاولتا تأكيد متزامنتان لحجزين متعارضين: تنجح واحدة فقط وتفشل الأخرى برسالة تعارض.
     * Assert that confirm runs in a transaction and issues FOR UPDATE on spaces (using DB::listen).
     */
    public function test_ac_021_booking_confirm_uses_transaction_and_for_update(): void
    {
        $meetingType = SpaceType::where('name', 'قاعة اجتماعات')->first();
        $space = Space::create([
            'code' => 'MTG-CONCUR',
            'name' => 'قاعة متزامنة',
            'type_id' => $meetingType->id,
            'capacity' => 4,
            'status' => SpaceStatus::ACTIVE,
        ]);

        $customer = Customer::create([
            'customer_code' => 'CUS-000001',
            'customer_type' => 'INDIVIDUAL',
            'full_name' => 'محمد السالم',
            'phone' => '0544444444',
            'is_active' => true,
            'created_by' => $this->admin->id,
        ]);

        $resA = $this->postJson('/api/v1/bookings', [
            'space_id' => $space->id,
            'customer_id' => $customer->id,
            'booking_type' => 'HOURLY',
            'start_at' => '2026-12-20 10:00:00',
            'end_at' => '2026-12-20 12:00:00',
            'seats' => 1,
        ]);
        $bAId = $resA->json('data.id');

        $resB = $this->postJson('/api/v1/bookings', [
            'space_id' => $space->id,
            'customer_id' => $customer->id,
            'booking_type' => 'HOURLY',
            'start_at' => '2026-12-20 11:00:00',
            'end_at' => '2026-12-20 13:00:00',
            'seats' => 1,
        ]);
        $bBId = $resB->json('data.id');

        // Track executed queries using DB::listen
        $queries = [];
        DB::listen(function ($query) use (&$queries) {
            $queries[] = $query->sql;
        });

        // 1. Confirm first booking
        $confA = $this->postJson("/api/v1/bookings/{$bAId}/confirm");
        $confA->assertStatus(200);

        // Verify that a query with 'for update' on spaces was executed
        $hasForUpdate = false;
        foreach ($queries as $sql) {
            if (stripos($sql, 'spaces') !== false && stripos($sql, 'for update') !== false) {
                $hasForUpdate = true;
                break;
            }
        }
        $this->assertTrue($hasForUpdate, 'Expected a SELECT ... FROM spaces ... FOR UPDATE query during booking confirmation');

        // 2. Second conflicting confirmation attempt fails with 409 conflict
        $confB = $this->postJson("/api/v1/bookings/{$bBId}/confirm");
        $confB->assertStatus(409);
        $confB->assertJsonFragment(['code' => 'BOOKING_CONFLICT']);
    }
}

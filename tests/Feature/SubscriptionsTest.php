<?php

namespace Tests\Feature;

use App\Enums\BookingSource;
use App\Enums\BookingStatus;
use App\Enums\PackageDurationUnit;
use App\Enums\ServiceCategory;
use App\Enums\SpaceStatus;
use App\Enums\SubscriptionStatus;
use App\Models\Customer;
use App\Models\Package;
use App\Models\Service;
use App\Models\Space;
use App\Models\SpaceType;
use App\Models\Subscription;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SubscriptionsTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;
    protected Customer $customer;
    protected Service $service;
    protected Package $monthlyPackage;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        $this->admin = User::where('username', 'admin')->first();
        Sanctum::actingAs($this->admin);

        $this->customer = Customer::create([
            'customer_code' => 'CUS-000001',
            'customer_type' => 'INDIVIDUAL',
            'full_name' => 'طارق الزهراني',
            'phone' => '0567890123',
            'is_active' => true,
            'created_by' => $this->admin->id,
        ]);

        $this->service = Service::create([
            'name' => 'مساحات العمل المشتركة',
            'category' => ServiceCategory::SPACE,
            'is_active' => true,
        ]);

        $this->monthlyPackage = Package::create([
            'service_id' => $this->service->id,
            'name' => 'باقة مكتب شهري',
            'duration_unit' => PackageDurationUnit::MONTH,
            'duration_count' => 1,
            'price' => '2500.00',
            'is_active' => true,
        ]);
    }

    /**
     * AC-003: تعريف باقة وإنشاء اشتراك بمدة يومية أو أسبوعية أو شهرية،
     * وحساب تاريخ النهاية (مثلاً: اشتراك شهري يبدأ 31 يناير ينتهي 28 فبراير في سنة غير كبيسة
     * و29 فبراير في سنة كبيسة، ويبدأ 12 نوفمبر فينتهي 11 ديسمبر) وحفظ لقطة السعر.
     */
    public function test_ac_003_subscription_period_end_dates_and_price_snapshot(): void
    {
        // 1. Non-leap year: 31 Jan 2025/2026 + 1 month -> ends 28 Feb 2026
        $sub1Res = $this->postJson('/api/v1/subscriptions', [
            'customer_id' => $this->customer->id,
            'package_id' => $this->monthlyPackage->id,
            'start_date' => '2026-01-31',
        ]);
        $sub1Res->assertStatus(201);
        $this->assertEquals('2026-01-31', $sub1Res->json('data.start_date'));
        $this->assertEquals('2026-02-28', $sub1Res->json('data.end_date'));
        $this->assertEquals('2500.00', $sub1Res->json('data.price_snapshot'));

        // 2. Leap year: 31 Jan 2028 + 1 month -> ends 29 Feb 2028
        $sub2Res = $this->postJson('/api/v1/subscriptions', [
            'customer_id' => $this->customer->id,
            'package_id' => $this->monthlyPackage->id,
            'start_date' => '2028-01-31',
        ]);
        $sub2Res->assertStatus(201);
        $this->assertEquals('2028-01-31', $sub2Res->json('data.start_date'));
        $this->assertEquals('2028-02-29', $sub2Res->json('data.end_date'));

        // 3. Middle of month: 12 Nov 2026 + 1 month -> ends 11 Dec 2026
        $sub3Res = $this->postJson('/api/v1/subscriptions', [
            'customer_id' => $this->customer->id,
            'package_id' => $this->monthlyPackage->id,
            'start_date' => '2026-11-12',
        ]);
        $sub3Res->assertStatus(201);
        $this->assertEquals('2026-11-12', $sub3Res->json('data.start_date'));
        $this->assertEquals('2026-12-11', $sub3Res->json('data.end_date'));
    }

    /**
     * AC-004: تجديد اشتراك مع الاحتفاظ بالفترة السابقة،
     * وتعديل سعر الباقة لا يغيّر الاشتراكات القائمة.
     */
    public function test_ac_004_subscription_renewal_and_package_price_change_isolation(): void
    {
        // 1. Create and activate initial subscription
        $subRes = $this->postJson('/api/v1/subscriptions', [
            'customer_id' => $this->customer->id,
            'package_id' => $this->monthlyPackage->id,
            'start_date' => '2026-06-01',
        ]);
        $subId = $subRes->json('data.id');
        $this->assertEquals('2026-06-30', $subRes->json('data.end_date'));
        $this->assertEquals('2500.00', $subRes->json('data.price_snapshot'));

        $this->postJson("/api/v1/subscriptions/{$subId}/activate")->assertStatus(200);

        // 2. Modify package price to 3000.00 SAR
        $this->putJson("/api/v1/packages/{$this->monthlyPackage->id}", [
            'price' => '3000.00',
        ])->assertStatus(200);

        // Verify existing subscription price snapshot was NOT affected (BR-015, BR-029)
        $subCheck = $this->getJson("/api/v1/subscriptions/{$subId}");
        $this->assertEquals('2500.00', $subCheck->json('data.price_snapshot'));

        // 3. Renew subscription -> begins 2026-07-01 (day after 2026-06-30) and uses NEW price 3000.00
        $renewRes = $this->postJson("/api/v1/subscriptions/{$subId}/renew");
        $renewRes->assertStatus(201);
        $this->assertEquals('2026-07-01', $renewRes->json('data.start_date'));
        $this->assertEquals('2026-07-30', $renewRes->json('data.end_date'));
        $this->assertEquals('3000.00', $renewRes->json('data.price_snapshot'));
        $this->assertEquals($subId, $renewRes->json('data.renewed_from_id'));

        // Original subscription remains ACTIVE with its original dates and price
        $oldSub = $this->getJson("/api/v1/subscriptions/{$subId}");
        $this->assertEquals('ACTIVE', $oldSub->json('data.status'));
        $this->assertEquals('2026-06-01', $oldSub->json('data.start_date'));
        $this->assertEquals('2026-06-30', $oldSub->json('data.end_date'));
        $this->assertEquals('2500.00', $oldSub->json('data.price_snapshot'));
    }

    /**
     * AC-020: تفعيل اشتراك مرتبط بمساحة ينشئ حجزاً مؤكداً، ويمنع حجزاً يدوياً متداخلاً،
     * ويرفض تفعيل اشتراك آخر على المساحة نفسها في فترة متداخلة، وإيقاف الاشتراك يحرر المساحة.
     */
    public function test_ac_020_subscription_space_booking_concurrency_and_suspension(): void
    {
        $officeType = SpaceType::where('name', 'مكتب خاص')->first();
        $space = Space::create([
            'code' => 'OFF-SUB-1',
            'name' => 'مكتب مخصص للاشتراك',
            'type_id' => $officeType->id,
            'service_id' => $this->service->id,
            'capacity' => 1,
            'status' => SpaceStatus::ACTIVE,
        ]);

        // 1. Create and activate Subscription A (2026-08-01 to 2026-08-31)
        $subA = $this->postJson('/api/v1/subscriptions', [
            'customer_id' => $this->customer->id,
            'package_id' => $this->monthlyPackage->id,
            'space_id' => $space->id,
            'seats' => 1,
            'start_date' => '2026-08-01',
        ])->json('data');

        $actRes = $this->postJson("/api/v1/subscriptions/{$subA['id']}/activate");
        $actRes->assertStatus(200);

        // Verify generated booking was created (D6)
        $this->assertDatabaseHas('bookings', [
            'space_id' => $space->id,
            'customer_id' => $this->customer->id,
            'subscription_id' => $subA['id'],
            'source' => 'SUBSCRIPTION',
            'status' => 'CONFIRMED',
            'seats' => 1,
            'start_at' => '2026-08-01 00:00:00',
            'end_at' => '2026-09-01 00:00:00',
        ]);

        // 2. Attempting a manual booking during this period must be rejected with 409
        $manualBooking = $this->postJson('/api/v1/bookings', [
            'space_id' => $space->id,
            'customer_id' => $this->customer->id,
            'booking_type' => 'HOURLY',
            'start_at' => '2026-08-15 10:00:00',
            'end_at' => '2026-08-15 12:00:00',
            'seats' => 1,
        ])->json('data');

        $confManual = $this->postJson("/api/v1/bookings/{$manualBooking['id']}/confirm");
        $confManual->assertStatus(409);
        $confManual->assertJsonFragment(['code' => 'BOOKING_CONFLICT']);

        // 3. Attempting to activate another subscription on same space in overlapping period must fail with 409
        $subB = $this->postJson('/api/v1/subscriptions', [
            'customer_id' => $this->customer->id,
            'package_id' => $this->monthlyPackage->id,
            'space_id' => $space->id,
            'seats' => 1,
            'start_date' => '2026-08-15',
        ])->json('data');

        $actSubB = $this->postJson("/api/v1/subscriptions/{$subB['id']}/activate");
        $actSubB->assertStatus(409);
        $actSubB->assertJsonFragment(['code' => 'BOOKING_CONFLICT']);

        // 4. Suspending Subscription A frees the space
        $suspendRes = $this->postJson("/api/v1/subscriptions/{$subA['id']}/suspend");
        $suspendRes->assertStatus(200);

        // Verify generated booking is CANCELLED
        $this->assertDatabaseHas('bookings', [
            'subscription_id' => $subA['id'],
            'status' => 'CANCELLED',
        ]);

        // Now confirming the manual booking succeeds!
        $confManualAfter = $this->postJson("/api/v1/bookings/{$manualBooking['id']}/confirm");
        $confManualAfter->assertStatus(200);
        $this->assertEquals('CONFIRMED', $confManualAfter->json('data.status'));
    }

    /**
     * D13: Scheduled command subscriptions:expire expires active subscriptions whose end_date is past.
     */
    public function test_d13_subscriptions_expire_command(): void
    {
        // Create active subscription with end_date in the past
        $sub = Subscription::create([
            'customer_id' => $this->customer->id,
            'package_id' => $this->monthlyPackage->id,
            'seats' => 1,
            'start_date' => '2026-01-01',
            'end_date' => '2026-01-31',
            'status' => SubscriptionStatus::ACTIVE,
            'price_snapshot' => '2500.00',
            'created_by' => $this->admin->id,
        ]);

        $this->artisan('subscriptions:expire')
            ->expectsOutput('Successfully expired 1 subscriptions.')
            ->assertExitCode(0);

        $this->assertEquals(SubscriptionStatus::EXPIRED, $sub->fresh()->status);
    }
}

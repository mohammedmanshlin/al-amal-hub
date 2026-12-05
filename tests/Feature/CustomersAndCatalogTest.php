<?php

namespace Tests\Feature;

use App\Enums\CustomerType;
use App\Enums\ServiceCategory;
use App\Models\Customer;
use App\Models\Package;
use App\Models\Service;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CustomersAndCatalogTest extends TestCase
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
     * AC-001: إنشاء عميل (فرد وشركة) والبحث عنه وفتح ملفه، وظهور تنبيه التكرار عند تطابق الهاتف أو الهوية دون دمج تلقائي.
     */
    public function test_ac_001_create_individual_and_company_customers_search_and_duplicate_warning(): void
    {
        // 1. Create INDIVIDUAL
        $individualResponse = $this->postJson('/api/v1/customers', [
            'customer_type' => 'INDIVIDUAL',
            'full_name' => 'أحمد محمد',
            'phone' => '0512345678',
            'id_number' => '1020304050',
            'email' => 'ahmed@example.com',
        ]);

        $individualResponse->assertStatus(201);
        $individualResponse->assertJsonStructure([
            'data' => ['id', 'customer_code', 'full_name', 'phone', 'customer_type'],
        ]);
        $this->assertStringStartsWith('CUS-', $individualResponse->json('data.customer_code'));

        $individualId = $individualResponse->json('data.id');

        // 2. Create COMPANY
        $companyResponse = $this->postJson('/api/v1/customers', [
            'customer_type' => 'COMPANY',
            'company_name' => 'شركة الأمل للتقنية',
            'contact_person' => 'خالد علي',
            'phone' => '0598765432',
            'id_number' => '7001234567',
            'email' => 'info@alamaltech.com',
        ]);

        $companyResponse->assertStatus(201);
        $companyResponse->assertJson([
            'data' => [
                'company_name' => 'شركة الأمل للتقنية',
                'contact_person' => 'خالد علي',
                'customer_type' => 'COMPANY',
            ],
        ]);

        // 3. Search for customer
        $searchResponse = $this->getJson('/api/v1/customers?search=أحمد');
        $searchResponse->assertStatus(200);
        $this->assertCount(1, $searchResponse->json('data'));
        $this->assertEquals('أحمد محمد', $searchResponse->json('data.0.full_name'));

        // 4. Open customer details / profile
        $showResponse = $this->getJson("/api/v1/customers/{$individualId}");
        $showResponse->assertStatus(200);
        $this->assertEquals('أحمد محمد', $showResponse->json('data.full_name'));

        // 5. Duplicate warning: create another customer with the same phone or id_number
        // Must NOT block creation, must NOT merge automatically, must include duplicate_warnings
        $duplicateResponse = $this->postJson('/api/v1/customers', [
            'customer_type' => 'INDIVIDUAL',
            'full_name' => 'محمد أحمد',
            'phone' => '0512345678', // Same phone
            'id_number' => '1020304050', // Same ID
        ]);

        $duplicateResponse->assertStatus(201);
        $this->assertArrayHasKey('duplicate_warnings', $duplicateResponse->json());
        $this->assertArrayHasKey('phone', $duplicateResponse->json('duplicate_warnings'));
        $this->assertArrayHasKey('id_number', $duplicateResponse->json('duplicate_warnings'));

        // Verify two separate customer records exist (no auto-merge)
        $this->assertDatabaseCount('customers', 3);

        // Dedicated duplicate check endpoint
        $checkDupResponse = $this->getJson('/api/v1/customers/check-duplicates?phone=0512345678');
        $checkDupResponse->assertStatus(200);
        $this->assertTrue($checkDupResponse->json('has_duplicates'));
    }

    /**
     * AC-002 (customer part): ظهور سجلات العميل في ملفه (profile).
     */
    public function test_ac_002_customer_profile_includes_related_records(): void
    {
        $customer = Customer::factory()->create([
            'full_name' => 'سارة عبدالله',
            'phone' => '0555555555',
            'customer_type' => CustomerType::INDIVIDUAL,
        ]);

        // Create a contract for this customer
        $contractResponse = $this->postJson('/api/v1/contracts', [
            'customer_id' => $customer->id,
            'title' => 'عقد احتضان سنوي',
            'start_date' => '2026-01-01',
            'end_date' => '2026-12-31',
            'terms_text' => 'شروط الاستخدام والاحتضان',
        ]);
        $contractResponse->assertStatus(201);

        // Get customer profile
        $profileResponse = $this->getJson("/api/v1/customers/{$customer->id}/profile");
        $profileResponse->assertStatus(200);

        $data = $profileResponse->json('data');
        $this->assertEquals($customer->id, $data['id']);
        $this->assertArrayHasKey('contracts', $data);
        $this->assertCount(1, $data['contracts']);
        $this->assertEquals('عقد احتضان سنوي', $data['contracts'][0]['title']);
    }

    /**
     * AC-005 (service part): تعريف الخدمات والباقات وإدارتها.
     */
    public function test_ac_005_service_part_catalog_management(): void
    {
        // 1. Create Service
        $serviceResponse = $this->postJson('/api/v1/services', [
            'name' => 'خدمات المساحات المشتركة',
            'category' => 'SPACE',
            'description' => 'مساحات عمل مشتركة مرنة',
        ]);

        $serviceResponse->assertStatus(201);
        $serviceId = $serviceResponse->json('data.id');

        // 2. Create Package for this service
        $packageResponse = $this->postJson('/api/v1/packages', [
            'service_id' => $serviceId,
            'name' => 'باقة شهرية - مساحة مشتركة',
            'duration_unit' => 'MONTH',
            'duration_count' => 1,
            'price' => 500.00,
            'terms' => 'تشمل الإنترنت والمشروبات',
        ]);

        $packageResponse->assertStatus(201);
        $packageId = $packageResponse->json('data.id');

        // 3. Deactivate and activate service
        $deactivateResponse = $this->postJson("/api/v1/services/{$serviceId}/deactivate");
        $deactivateResponse->assertStatus(200);
        $this->assertFalse(Service::find($serviceId)->is_active);

        $activateResponse = $this->postJson("/api/v1/services/{$serviceId}/activate");
        $activateResponse->assertStatus(200);
        $this->assertTrue(Service::find($serviceId)->is_active);

        // 4. Deactivate package
        $deactivatePkg = $this->postJson("/api/v1/packages/{$packageId}/deactivate");
        $deactivatePkg->assertStatus(200);
        $this->assertFalse(Package::find($packageId)->is_active);
    }
}


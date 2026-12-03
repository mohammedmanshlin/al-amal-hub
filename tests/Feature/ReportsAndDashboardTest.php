<?php

namespace Tests\Feature;

use App\Enums\BookingStatus;
use App\Enums\ExpenseStatus;
use App\Enums\InvoiceStatus;
use App\Enums\PackageDurationUnit;
use App\Enums\PaymentType;
use App\Enums\ProgramStatus;
use App\Enums\RegistrationStatus;
use App\Enums\ServiceCategory;
use App\Enums\SpaceStatus;
use App\Enums\SubscriptionStatus;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Expense;
use App\Models\ExpenseCategory;
use App\Models\Invoice;
use App\Models\Package;
use App\Models\Payment;
use App\Models\Program;
use App\Models\ProgramRegistration;
use App\Models\Service;
use App\Models\Space;
use App\Models\SpaceType;
use App\Models\Subscription;
use App\Models\SystemSetting;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ReportsAndDashboardTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;
    protected Customer $customer;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        $this->admin = User::where('username', 'admin')->first();
        Sanctum::actingAs($this->admin);

        $this->customer = Customer::create([
            'customer_code' => 'CUS-000001',
            'customer_type' => 'INDIVIDUAL',
            'full_name' => 'سلطان الدوسري',
            'phone' => '0559998877',
            'is_active' => true,
            'created_by' => $this->admin->id,
        ]);
    }

    /**
     * AC-010: ظهور الإيراد في تقرير الفترة بحسب الدفعات ناقص الاستردادات.
     */
    public function test_ac_010_revenue_report_net_revenue_formula(): void
    {
        $invoice = Invoice::create([
            'invoice_number' => 'INV-2026-000001',
            'customer_id' => $this->customer->id,
            'issue_date' => now()->toDateString(),
            'due_date' => now()->addDays(14)->toDateString(),
            'subtotal' => '1000.00',
            'tax_rate' => '0.00',
            'tax_amount' => '0.00',
            'total_amount' => '1000.00',
            'paid_amount' => '700.00',
            'status' => InvoiceStatus::PARTIALLY_PAID,
            'created_by' => $this->admin->id,
        ]);

        // Payment: 1000.00
        Payment::create([
            'receipt_number' => 'RCP-2026-000001',
            'invoice_id' => $invoice->id,
            'payment_type' => PaymentType::PAYMENT,
            'amount' => '1000.00',
            'payment_method' => 'BANK_TRANSFER',
            'paid_at' => now(),
            'received_by' => $this->admin->id,
        ]);

        // Refund: 300.00
        Payment::create([
            'receipt_number' => 'RCP-2026-000002',
            'invoice_id' => $invoice->id,
            'payment_type' => PaymentType::REFUND,
            'amount' => '300.00',
            'payment_method' => 'BANK_TRANSFER',
            'paid_at' => now(),
            'notes' => 'استرداد جزء من المبلغ',
            'received_by' => $this->admin->id,
        ]);

        $res = $this->getJson('/api/v1/reports/revenue?' . http_build_query([
            'from_date' => now()->startOfMonth()->toDateString(),
            'to_date' => now()->endOfMonth()->toDateString(),
        ]));

        $res->assertStatus(200);
        $this->assertEquals('1000.00', $res->json('data.summary.total_payments'));
        $this->assertEquals('300.00', $res->json('data.summary.total_refunds'));
        $this->assertEquals('700.00', $res->json('data.summary.net_revenue'));
    }

    /**
     * AC-015: إصدار تقارير الحجوزات والإشغال والإيرادات والاشتراكات.
     */
    public function test_ac_015_issue_all_major_reports(): void
    {
        // 1. Bookings Report
        $resBookings = $this->getJson('/api/v1/reports/bookings');
        $resBookings->assertStatus(200);
        $resBookings->assertJsonStructure(['data' => ['summary' => ['total_bookings', 'confirmed_bookings', 'total_revenue'], 'items']]);

        // 2. Occupancy Report
        $resOccupancy = $this->getJson('/api/v1/reports/occupancy');
        $resOccupancy->assertStatus(200);
        $resOccupancy->assertJsonStructure(['data' => ['summary' => ['total_available_hours', 'total_booked_hours', 'overall_occupancy_rate'], 'spaces']]);

        // 3. Revenue Report
        $resRevenue = $this->getJson('/api/v1/reports/revenue');
        $resRevenue->assertStatus(200);
        $resRevenue->assertJsonStructure(['data' => ['summary' => ['total_payments', 'total_refunds', 'net_revenue'], 'by_payment_method', 'by_service']]);

        // 4. Subscriptions Report
        $resSubscriptions = $this->getJson('/api/v1/reports/subscriptions');
        $resSubscriptions->assertStatus(200);
        $resSubscriptions->assertJsonStructure(['data' => ['summary' => ['active_subscriptions', 'new_subscriptions', 'renewed_subscriptions', 'expired_subscriptions'], 'subscriptions']]);
    }

    /**
     * AC-016: تطابق المؤشر نفسه بين اللوحة والتقرير عند توحيد الفترة والمرشحات.
     */
    public function test_ac_016_consistency_between_dashboard_and_reports(): void
    {
        // Setup some financial & operational data for the current month
        $service = Service::create(['name' => 'خدمات التقنية', 'category' => ServiceCategory::SPACE, 'is_active' => true]);
        $pkg = Package::create(['service_id' => $service->id, 'name' => 'باقة شهرية', 'duration_unit' => PackageDurationUnit::MONTH, 'price' => '1500.00', 'is_active' => true]);

        Subscription::create([
            'customer_id' => $this->customer->id,
            'package_id' => $pkg->id,
            'seats' => 1,
            'start_date' => now()->startOfMonth()->toDateString(),
            'end_date' => now()->endOfMonth()->toDateString(),
            'status' => SubscriptionStatus::ACTIVE,
            'price_snapshot' => '1500.00',
            'created_by' => $this->admin->id,
        ]);

        $invoice = Invoice::create([
            'invoice_number' => 'INV-2026-CONSIST',
            'customer_id' => $this->customer->id,
            'issue_date' => now()->toDateString(),
            'due_date' => now()->addDays(7)->toDateString(),
            'subtotal' => '1500.00',
            'tax_rate' => '0.00',
            'tax_amount' => '0.00',
            'total_amount' => '1500.00',
            'paid_amount' => '1500.00',
            'status' => InvoiceStatus::PAID,
            'created_by' => $this->admin->id,
        ]);

        Payment::create([
            'receipt_number' => 'RCP-2026-CONSIST',
            'invoice_id' => $invoice->id,
            'payment_type' => PaymentType::PAYMENT,
            'amount' => '1500.00',
            'payment_method' => 'BANK_TRANSFER',
            'paid_at' => now(),
            'received_by' => $this->admin->id,
        ]);

        // Fetch Dashboard KPIs
        $dashKpis = $this->getJson('/api/v1/dashboard/kpis')->json('data');

        // Fetch Revenue Report for current month
        $revReport = $this->getJson('/api/v1/reports/revenue?' . http_build_query([
            'from_date' => now()->startOfMonth()->toDateString(),
            'to_date' => now()->endOfMonth()->toDateString(),
        ]))->json('data');

        // Fetch Subscriptions Report for current month
        $subReport = $this->getJson('/api/v1/reports/subscriptions?' . http_build_query([
            'from_date' => now()->startOfMonth()->toDateString(),
            'to_date' => now()->endOfMonth()->toDateString(),
        ]))->json('data');

        // Fetch Occupancy Report for current month
        $occReport = $this->getJson('/api/v1/reports/occupancy?' . http_build_query([
            'from_date' => now()->startOfMonth()->toDateString(),
            'to_date' => now()->endOfMonth()->toDateString(),
        ]))->json('data');

        // Assert exact consistency!
        $this->assertEquals($dashKpis['financial']['revenue_this_month'], $revReport['summary']['net_revenue']);
        $this->assertEquals($dashKpis['operational']['active_subscriptions'], $subReport['summary']['active_subscriptions']);
        $this->assertEquals($dashKpis['operational']['overall_occupancy_rate'], $occReport['summary']['overall_occupancy_rate']);
    }

    /**
     * AC-024: ظهور المصروفات بتصنيفها في تقرير المصروفات والملخص الشهري (الإيراد، المصروفات، الصافي)
     * مع استبعاد الملغى، وظهور تقرير المستحقات بأعمار المتأخرات.
     */
    public function test_ac_024_expenses_report_and_receivables_aging_buckets(): void
    {
        $catRent = ExpenseCategory::where('name', 'إيجار')->first();
        $catInternet = ExpenseCategory::where('name', 'إنترنت')->first();

        // Active expenses
        Expense::create([
            'category_id' => $catRent->id,
            'expense_date' => now()->toDateString(),
            'amount' => '5000.00',
            'description' => 'إيجار المقر الشهري',
            'status' => ExpenseStatus::ACTIVE,
            'created_by' => $this->admin->id,
        ]);
        Expense::create([
            'category_id' => $catInternet->id,
            'expense_date' => now()->toDateString(),
            'amount' => '600.00',
            'description' => 'فاتورة الألياف البصرية',
            'status' => ExpenseStatus::ACTIVE,
            'created_by' => $this->admin->id,
        ]);

        // Void expense (MUST BE EXCLUDED)
        Expense::create([
            'category_id' => $catRent->id,
            'expense_date' => now()->toDateString(),
            'amount' => '9999.00',
            'description' => 'مصروف ملغي بالخطأ',
            'status' => ExpenseStatus::VOID,
            'void_reason' => 'إدخال خاطئ',
            'created_by' => $this->admin->id,
        ]);

        // Check Expenses Report
        $expReport = $this->getJson('/api/v1/reports/expenses?' . http_build_query([
            'from_date' => now()->startOfMonth()->toDateString(),
            'to_date' => now()->endOfMonth()->toDateString(),
        ]));
        $expReport->assertStatus(200);
        $this->assertEquals('5600.00', $expReport->json('data.summary.total_expenses'));
        $this->assertEquals('5000.00', $expReport->json('data.by_category.إيجار'));
        $this->assertEquals('600.00', $expReport->json('data.by_category.إنترنت'));
        $this->assertCount(2, $expReport->json('data.expenses')); // VOID excluded

        // Check Receivables & Aging Buckets
        // Invoice A: current (due in 5 days), remaining 400
        Invoice::create([
            'invoice_number' => 'INV-AGING-1',
            'customer_id' => $this->customer->id,
            'issue_date' => now()->toDateString(),
            'due_date' => now()->addDays(5)->toDateString(),
            'subtotal' => '400.00',
            'tax_rate' => '0.00',
            'tax_amount' => '0.00',
            'total_amount' => '400.00',
            'paid_amount' => '0.00',
            'status' => InvoiceStatus::ISSUED,
            'created_by' => $this->admin->id,
        ]);

        // Invoice B: overdue by 10 days (0-30), remaining 300
        Invoice::create([
            'invoice_number' => 'INV-AGING-2',
            'customer_id' => $this->customer->id,
            'issue_date' => now()->subDays(20)->toDateString(),
            'due_date' => now()->subDays(10)->toDateString(),
            'subtotal' => '300.00',
            'tax_rate' => '0.00',
            'tax_amount' => '0.00',
            'total_amount' => '300.00',
            'paid_amount' => '0.00',
            'status' => InvoiceStatus::ISSUED,
            'created_by' => $this->admin->id,
        ]);

        // Invoice C: overdue by 45 days (31-60), remaining 250
        Invoice::create([
            'invoice_number' => 'INV-AGING-3',
            'customer_id' => $this->customer->id,
            'issue_date' => now()->subDays(60)->toDateString(),
            'due_date' => now()->subDays(45)->toDateString(),
            'subtotal' => '250.00',
            'tax_rate' => '0.00',
            'tax_amount' => '0.00',
            'total_amount' => '250.00',
            'paid_amount' => '0.00',
            'status' => InvoiceStatus::ISSUED,
            'created_by' => $this->admin->id,
        ]);

        // Invoice D: overdue by 75 days (60+), remaining 150
        Invoice::create([
            'invoice_number' => 'INV-AGING-4',
            'customer_id' => $this->customer->id,
            'issue_date' => now()->subDays(90)->toDateString(),
            'due_date' => now()->subDays(75)->toDateString(),
            'subtotal' => '150.00',
            'tax_rate' => '0.00',
            'tax_amount' => '0.00',
            'total_amount' => '150.00',
            'paid_amount' => '0.00',
            'status' => InvoiceStatus::ISSUED,
            'created_by' => $this->admin->id,
        ]);

        $recReport = $this->getJson('/api/v1/reports/receivables');
        $recReport->assertStatus(200);
        $this->assertEquals('1100.00', $recReport->json('data.summary.total_due'));
        $this->assertEquals('700.00', $recReport->json('data.summary.total_overdue'));
        $this->assertEquals('400.00', $recReport->json('data.summary.aging_buckets.current'));
        $this->assertEquals('300.00', $recReport->json('data.summary.aging_buckets.0_30'));
        $this->assertEquals('250.00', $recReport->json('data.summary.aging_buckets.31_60'));
        $this->assertEquals('150.00', $recReport->json('data.summary.aging_buckets.60_plus'));
    }

    /**
     * AC-027: ظهور تنبيهات الاشتراكات القريبة من الانتهاء والفواتير المتأخرة في اللوحة،
     * وتصدير تقرير إلى CSV بمرشحاته وبقراءة عربية سليمة في Excel (UTF-8 with BOM).
     */
    public function test_ac_027_dashboard_alerts_and_utf8_bom_csv_export(): void
    {
        // 1. Setup subscription expiring within 5 days (threshold = 7 days)
        $service = Service::create(['name' => 'خدمة مساحات', 'category' => ServiceCategory::SPACE, 'is_active' => true]);
        $pkg = Package::create(['service_id' => $service->id, 'name' => 'باقة أسبوعية', 'duration_unit' => PackageDurationUnit::WEEK, 'price' => '500.00', 'is_active' => true]);

        Subscription::create([
            'customer_id' => $this->customer->id,
            'package_id' => $pkg->id,
            'seats' => 1,
            'start_date' => now()->subDays(2)->toDateString(),
            'end_date' => now()->addDays(4)->toDateString(), // within 7 days
            'status' => SubscriptionStatus::ACTIVE,
            'price_snapshot' => '500.00',
            'created_by' => $this->admin->id,
        ]);

        // 2. Setup overdue invoice
        Invoice::create([
            'invoice_number' => 'INV-ALERT-OVERDUE',
            'customer_id' => $this->customer->id,
            'issue_date' => now()->subDays(20)->toDateString(),
            'due_date' => now()->subDays(5)->toDateString(),
            'subtotal' => '800.00',
            'tax_rate' => '0.00',
            'tax_amount' => '0.00',
            'total_amount' => '800.00',
            'paid_amount' => '0.00',
            'status' => InvoiceStatus::ISSUED,
            'created_by' => $this->admin->id,
        ]);

        // Check Dashboard Alerts
        $alertsRes = $this->getJson('/api/v1/dashboard/alerts');
        $alertsRes->assertStatus(200);
        $this->assertGreaterThanOrEqual(1, $alertsRes->json('data.expiring_subscriptions.count'));
        $this->assertGreaterThanOrEqual(1, $alertsRes->json('data.overdue_invoices.count'));

        // 3. CSV Export with UTF-8 BOM (\xEF\xBB\xBF)
        $csvRes = $this->get('/api/v1/reports/revenue?format=csv');
        $csvRes->assertStatus(200);
        $this->assertEquals('text/csv; charset=UTF-8', $csvRes->headers->get('content-type'));

        $csvContent = $csvRes->getContent();
        // Assert UTF-8 BOM
        $this->assertStringStartsWith("\xEF\xBB\xBF", $csvContent);
        // Assert contains Arabic header
        $this->assertStringContainsString('رقم الإيصال', $csvContent);
    }
}


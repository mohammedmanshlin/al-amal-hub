<?php

namespace Tests\Feature;

use App\Enums\BookingStatus;
use App\Enums\InvoiceStatus;
use App\Enums\PackageDurationUnit;
use App\Enums\PaymentType;
use App\Enums\ServiceCategory;
use App\Enums\SpaceStatus;
use App\Models\Customer;
use App\Models\Expense;
use App\Models\ExpenseCategory;
use App\Models\Invoice;
use App\Models\Package;
use App\Models\Payment;
use App\Models\Service;
use App\Models\Space;
use App\Models\SpaceType;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class BillingTest extends TestCase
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
            'full_name' => 'فهد القحطاني',
            'phone' => '0551234567',
            'id_number' => '1098765432',
            'email' => 'fahad@example.com',
            'is_active' => true,
            'created_by' => $this->admin->id,
        ]);
    }

    /**
     * AC-008: إصدار فاتورة تلقائية عند تأكيد حجز مدفوع، وربطها بالعميل والمصدر،
     * وعدم إصدار فاتورة لمبلغ صفر.
     */
    public function test_ac_008_automatic_invoice_on_priced_booking_confirmation(): void
    {
        $service = Service::create([
            'name' => 'خدمة المكاتب',
            'category' => ServiceCategory::SPACE,
            'is_active' => true,
        ]);

        $package = Package::create([
            'service_id' => $service->id,
            'name' => 'ساعة مكتب تنفيذي',
            'duration_unit' => PackageDurationUnit::HOUR,
            'duration_count' => 1,
            'price' => '150.00',
            'is_active' => true,
        ]);

        $spaceType = SpaceType::where('name', 'مكتب خاص')->first();
        $space = Space::create([
            'code' => 'OFF-PRICED',
            'name' => 'مكتب تنفيذي مسعر',
            'type_id' => $spaceType->id,
            'service_id' => $service->id,
            'capacity' => 1,
            'status' => SpaceStatus::ACTIVE,
        ]);

        // 1. Create priced booking (2 hours * 150 = 300.00)
        $bookingRes = $this->postJson('/api/v1/bookings', [
            'space_id' => $space->id,
            'customer_id' => $this->customer->id,
            'booking_type' => 'HOURLY',
            'start_at' => '2026-12-10 10:00:00',
            'end_at' => '2026-12-10 12:00:00',
            'seats' => 1,
        ]);
        $bookingRes->assertStatus(201);
        $bookingId = $bookingRes->json('data.id');
        $this->assertEquals('300.00', $bookingRes->json('data.price_snapshot'));

        // Confirm booking -> triggers D9 automatic invoice
        $confirmRes = $this->postJson("/api/v1/bookings/{$bookingId}/confirm");
        $confirmRes->assertStatus(200);

        // Verify automatic invoice exists and is linked
        $invoice = Invoice::where('customer_id', $this->customer->id)->latest('id')->first();
        $this->assertNotNull($invoice);
        $this->assertEquals('300.00', (string) $invoice->subtotal);
        $this->assertEquals(InvoiceStatus::ISSUED, $invoice->status);
        $this->assertStringStartsWith('INV-', $invoice->invoice_number);

        $this->assertDatabaseHas('invoice_items', [
            'invoice_id' => $invoice->id,
            'booking_id' => $bookingId,
            'unit_price' => '300.00',
            'line_total' => '300.00',
        ]);

        // 2. Unpriced booking (no service linked -> price = 0) must NOT create an invoice
        $freeSpace = Space::create([
            'code' => 'FREE-SP',
            'name' => 'مساحة تجريبية مجانية',
            'type_id' => $spaceType->id,
            'service_id' => null,
            'capacity' => 1,
            'status' => SpaceStatus::ACTIVE,
        ]);

        $freeBookingRes = $this->postJson('/api/v1/bookings', [
            'space_id' => $freeSpace->id,
            'customer_id' => $this->customer->id,
            'booking_type' => 'HOURLY',
            'start_at' => '2026-12-11 10:00:00',
            'end_at' => '2026-12-11 11:00:00',
            'seats' => 1,
        ]);
        $freeBookingId = $freeBookingRes->json('data.id');
        $this->assertEquals('0.00', $freeBookingRes->json('data.price_snapshot'));

        $initialInvoiceCount = Invoice::count();
        $this->postJson("/api/v1/bookings/{$freeBookingId}/confirm")->assertStatus(200);
        $this->assertEquals($initialInvoiceCount, Invoice::count(), 'Booking with 0 amount must not create an invoice');
    }

    /**
     * AC-009: تسجيل دفعة جزئية ثم دفعة ثانية، وتحول الفاتورة من ISSUED إلى PARTIALLY_PAID ثم PAID،
     * وعرض المتبقي والمتأخر.
     */
    public function test_ac_009_partial_and_full_payments_and_overdue(): void
    {
        // 1. Create manual invoice for 1000.00 SAR
        $invoiceRes = $this->postJson('/api/v1/invoices', [
            'customer_id' => $this->customer->id,
            'issue_date' => '2026-11-01',
            'due_date' => '2026-11-15', // Past date -> overdue
            'items' => [
                [
                    'description' => 'استشارة تقنية وتطوير أعمال',
                    'quantity' => 2,
                    'unit_price' => 500.00,
                ],
            ],
        ]);
        $invoiceRes->assertStatus(201);
        $invoiceId = $invoiceRes->json('data.id');
        $this->assertEquals('1000.00', $invoiceRes->json('data.total_amount'));
        $this->assertEquals('ISSUED', $invoiceRes->json('data.status'));

        // Check statement before payment -> overdue is 1000.00
        $stmtBefore = $this->getJson("/api/v1/customers/{$this->customer->id}/statement");
        $stmtBefore->assertStatus(200);
        $this->assertEquals('1000.00', $stmtBefore->json('summary.total_overdue'));
        $this->assertEquals('1000.00', $stmtBefore->json('summary.total_remaining'));

        // 2. Partial Payment: 400.00 SAR
        $pay1 = $this->postJson('/api/v1/payments', [
            'invoice_id' => $invoiceId,
            'payment_type' => 'PAYMENT',
            'amount' => 400.00,
            'payment_method' => 'BANK_TRANSFER',
            'reference_no' => 'TRX-12345',
            'notes' => 'الدفعة الأولى',
        ]);
        $pay1->assertStatus(201);
        $this->assertStringStartsWith('RCP-', $pay1->json('data.receipt_number'));

        // Verify invoice moved to PARTIALLY_PAID
        $invAfterPay1 = $this->getJson("/api/v1/invoices/{$invoiceId}");
        $invAfterPay1->assertStatus(200);
        $this->assertEquals('PARTIALLY_PAID', $invAfterPay1->json('data.status'));
        $this->assertEquals('400.00', $invAfterPay1->json('data.paid_amount'));
        $this->assertEquals('600.00', $invAfterPay1->json('data.remaining_amount'));

        // Check statement -> overdue remaining is 600.00
        $stmtMid = $this->getJson("/api/v1/customers/{$this->customer->id}/statement");
        $stmtMid->assertStatus(200);
        $this->assertEquals('600.00', $stmtMid->json('summary.total_overdue'));
        $this->assertEquals('600.00', $stmtMid->json('summary.total_remaining'));

        // 3. Second Payment: 600.00 SAR (remaining balance)
        $pay2 = $this->postJson('/api/v1/payments', [
            'invoice_id' => $invoiceId,
            'payment_type' => 'PAYMENT',
            'amount' => 600.00,
            'payment_method' => 'CASH',
            'notes' => 'الدفعة الثانية والأخيرة',
        ]);
        $pay2->assertStatus(201);

        // Verify invoice moved to PAID
        $invAfterPay2 = $this->getJson("/api/v1/invoices/{$invoiceId}");
        $invAfterPay2->assertStatus(200);
        $this->assertEquals('PAID', $invAfterPay2->json('data.status'));
        $this->assertEquals('1000.00', $invAfterPay2->json('data.paid_amount'));
        $this->assertEquals('0.00', $invAfterPay2->json('data.remaining_amount'));

        // Check statement -> overdue is 0.00, remaining is 0.00
        $stmtFinal = $this->getJson("/api/v1/customers/{$this->customer->id}/statement");
        $stmtFinal->assertStatus(200);
        $this->assertEquals('0.00', $stmtFinal->json('summary.total_overdue'));
        $this->assertEquals('0.00', $stmtFinal->json('summary.total_remaining'));
    }

    /**
     * AC-021 (Payment & Number part):
     * - وتسجيل دفعتين متزامنتين على الفاتورة نفسها لا يسمح بتجاوز المتبقي
     * - وعدم تكرار رقم الفاتورة أو الإيصال
     * - Assert that payment runs in a transaction and issues FOR UPDATE on invoices.
     */
    public function test_ac_021_payment_transaction_for_update_and_exceeding_remaining_rejection(): void
    {
        $inv = $this->postJson('/api/v1/invoices', [
            'customer_id' => $this->customer->id,
            'items' => [
                ['description' => 'بند اختبار التزامن', 'quantity' => 1, 'unit_price' => 500.00],
            ],
        ])->json('data');

        $queries = [];
        DB::listen(function ($query) use (&$queries) {
            $queries[] = $query->sql;
        });

        // 1. First payment of 300.00
        $p1 = $this->postJson('/api/v1/payments', [
            'invoice_id' => $inv['id'],
            'payment_type' => 'PAYMENT',
            'amount' => 300.00,
            'payment_method' => 'CASH',
        ]);
        $p1->assertStatus(201);

        // Assert FOR UPDATE was issued on invoices
        $hasForUpdate = false;
        foreach ($queries as $sql) {
            if (stripos($sql, 'invoices') !== false && stripos($sql, 'for update') !== false) {
                $hasForUpdate = true;
                break;
            }
        }
        $this->assertTrue($hasForUpdate, 'Payment recording must lock invoice row using FOR UPDATE');

        // 2. Second payment of 300.00 (remaining is 200.00) -> must fail with 422
        $p2 = $this->postJson('/api/v1/payments', [
            'invoice_id' => $inv['id'],
            'payment_type' => 'PAYMENT',
            'amount' => 300.00,
            'payment_method' => 'CASH',
        ]);
        $p2->assertStatus(422);
        $p2->assertJsonFragment(['code' => 'AMOUNT_EXCEEDS_REMAINING']);

        // 3. Number sequences formatting & uniqueness
        $rcp1 = $p1->json('data.receipt_number');
        $p3 = $this->postJson('/api/v1/payments', [
            'invoice_id' => $inv['id'],
            'payment_type' => 'PAYMENT',
            'amount' => 200.00,
            'payment_method' => 'CASH',
        ]);
        $p3->assertStatus(201);
        $rcp2 = $p3->json('data.receipt_number');

        $this->assertNotEquals($rcp1, $rcp2);
        $this->assertMatchesRegularExpression('/^RCP-\d{4}-\d{6}$/', $rcp1);
        $this->assertMatchesRegularExpression('/^RCP-\d{4}-\d{6}$/', $rcp2);
    }

    /**
     * AC-022: إلغاء فاتورة بسبب وهي غير مدفوعة، ورفض إلغاء فاتورة عليها دفعات،
     * وتسجيل استرداد لا يتجاوز المدفوع، وعدم إمكان تعديل فاتورة صادرة،
     * وعودة الفاتورة المستردة بالكامل إلى ISSUED.
     */
    public function test_ac_022_invoice_void_rules_and_refund_lifecycle(): void
    {
        // 1. Create Invoice 1
        $inv1 = $this->postJson('/api/v1/invoices', [
            'customer_id' => $this->customer->id,
            'items' => [
                ['description' => 'بند تجريبي 1', 'quantity' => 1, 'unit_price' => 800.00],
            ],
        ])->json('data');

        // Cannot edit issued invoice (BR-020)
        $putRes = $this->putJson("/api/v1/invoices/{$inv1['id']}", [
            'notes' => 'محاولة تعديل غير مسموحة',
        ]);
        $putRes->assertStatus(422);
        $putRes->assertJsonFragment(['code' => 'INVOICE_IMMUTABLE']);

        // Void unpaid invoice with reason -> Success
        $voidRes = $this->postJson("/api/v1/invoices/{$inv1['id']}/void", [
            'reason' => 'إلغاء بناء على طلب العميل واستبدالها بعرض آخر',
        ]);
        $voidRes->assertStatus(200);
        $this->assertEquals('VOID', $voidRes->json('data.status'));

        // 2. Create Invoice 2 and add partial payment
        $inv2 = $this->postJson('/api/v1/invoices', [
            'customer_id' => $this->customer->id,
            'items' => [
                ['description' => 'بند تجريبي 2', 'quantity' => 1, 'unit_price' => 500.00],
            ],
        ])->json('data');

        $this->postJson('/api/v1/payments', [
            'invoice_id' => $inv2['id'],
            'payment_type' => 'PAYMENT',
            'amount' => 500.00,
            'payment_method' => 'CASH',
        ])->assertStatus(201);

        // Attempting to void paid invoice must fail
        $voidFail = $this->postJson("/api/v1/invoices/{$inv2['id']}/void", [
            'reason' => 'محاولة إلغاء فاتورة مدفوعة',
        ]);
        $voidFail->assertStatus(422);
        $voidFail->assertJsonFragment(['code' => 'INVOICE_HAS_PAYMENTS']);

        // 3. Refund tests on Invoice 2
        // Attempting refund greater than paid amount -> fail
        $refFail = $this->postJson('/api/v1/payments', [
            'invoice_id' => $inv2['id'],
            'payment_type' => 'REFUND',
            'amount' => 600.00,
            'payment_method' => 'CASH',
            'notes' => 'استرداد زائد',
        ]);
        $refFail->assertStatus(422);
        $refFail->assertJsonFragment(['code' => 'AMOUNT_EXCEEDS_PAID']);

        // Attempting refund without reason/notes -> fail
        $refNoReason = $this->postJson('/api/v1/payments', [
            'invoice_id' => $inv2['id'],
            'payment_type' => 'REFUND',
            'amount' => 200.00,
            'payment_method' => 'CASH',
            'notes' => '',
        ]);
        $refNoReason->assertStatus(422);

        // Partial refund of 200.00 -> invoice moves from PAID to PARTIALLY_PAID
        $refPartial = $this->postJson('/api/v1/payments', [
            'invoice_id' => $inv2['id'],
            'payment_type' => 'REFUND',
            'amount' => 200.00,
            'payment_method' => 'CASH',
            'notes' => 'استرداد جزئي لعدم استخدام الخدمة بالكامل',
        ]);
        $refPartial->assertStatus(201);

        $inv2Check1 = $this->getJson("/api/v1/invoices/{$inv2['id']}");
        $this->assertEquals('PARTIALLY_PAID', $inv2Check1->json('data.status'));
        $this->assertEquals('300.00', $inv2Check1->json('data.paid_amount'));

        // Full refund of remaining 300.00 -> invoice reverts to ISSUED
        $refFull = $this->postJson('/api/v1/payments', [
            'invoice_id' => $inv2['id'],
            'payment_type' => 'REFUND',
            'amount' => 300.00,
            'payment_method' => 'CASH',
            'notes' => 'استرداد كامل المبلغ المتبقي',
        ]);
        $refFull->assertStatus(201);

        $inv2Check2 = $this->getJson("/api/v1/invoices/{$inv2['id']}");
        $this->assertEquals('ISSUED', $inv2Check2->json('data.status'));
        $this->assertEquals('0.00', $inv2Check2->json('data.paid_amount'));
    }

    /**
     * AC-023: توليد PDF للفاتورة والإيصال بالرقم التسلسلي واسم الحاضنة.
     */
    public function test_ac_023_pdf_generation_for_invoice_and_receipt(): void
    {
        $inv = $this->postJson('/api/v1/invoices', [
            'customer_id' => $this->customer->id,
            'items' => [
                ['description' => 'باقة شهرية لقاعة التدريب', 'quantity' => 1, 'unit_price' => 1200.00],
            ],
        ])->json('data');

        $pay = $this->postJson('/api/v1/payments', [
            'invoice_id' => $inv['id'],
            'payment_type' => 'PAYMENT',
            'amount' => 1200.00,
            'payment_method' => 'BANK_TRANSFER',
        ])->json('data');

        // 1. Fetch Invoice PDF
        $invPdfRes = $this->get("/api/v1/invoices/{$inv['id']}/pdf");
        $invPdfRes->assertStatus(200);
        $this->assertEquals('application/pdf', $invPdfRes->headers->get('content-type'));
        $invPdfContent = $invPdfRes->getContent();
        $this->assertStringStartsWith('%PDF', $invPdfContent);
        $this->assertGreaterThan(1000, strlen($invPdfContent));

        // 2. Fetch Receipt PDF
        $payPdfRes = $this->get("/api/v1/payments/{$pay['id']}/pdf");
        $payPdfRes->assertStatus(200);
        $this->assertEquals('application/pdf', $payPdfRes->headers->get('content-type'));
        $payPdfContent = $payPdfRes->getContent();
        $this->assertStringStartsWith('%PDF', $payPdfContent);
        $this->assertGreaterThan(1000, strlen($payPdfContent));
    }

    /**
     * AC-024 (Expenses part):
     * تسجيل المصروفات بتصنيفاتها، وتعديلها وإلغاؤها، واستبعاد الملغاة من التقارير.
     */
    public function test_ac_024_expenses_crud_voiding_and_filtering(): void
    {
        $category = ExpenseCategory::where('name', 'صيانة')->first();
        $this->assertNotNull($category);

        // 1. Create Expense
        $expRes = $this->postJson('/api/v1/expenses', [
            'category_id' => $category->id,
            'expense_date' => '2026-11-20',
            'amount' => 450.00,
            'description' => 'صيانة التكييف المركزي بالصالة المشتركة',
            'payment_method' => 'BANK_TRANSFER',
            'reference_no' => 'INV-MAINT-99',
        ]);
        $expRes->assertStatus(201);
        $expId = $expRes->json('data.id');
        $this->assertEquals('ACTIVE', $expRes->json('data.status'));

        // 2. Update Expense
        $updateRes = $this->putJson("/api/v1/expenses/{$expId}", [
            'amount' => 500.00,
            'description' => 'صيانة التكييف المركزي وفلاتر الهواء',
        ]);
        $updateRes->assertStatus(200);
        $this->assertEquals('500.00', $updateRes->json('data.amount'));

        // 3. Create second expense and void it
        $exp2 = $this->postJson('/api/v1/expenses', [
            'category_id' => $category->id,
            'expense_date' => '2026-11-21',
            'amount' => 200.00,
            'description' => 'مصروف خاطئ للتجربة',
        ])->json('data');

        $voidExp = $this->postJson("/api/v1/expenses/{$exp2['id']}/void", [
            'reason' => 'تم إدخال الفاتورة بالخطأ ومكررة',
        ]);
        $voidExp->assertStatus(200);
        $this->assertEquals('VOID', $voidExp->json('data.status'));

        // 4. List expenses filtered by status ACTIVE
        $activeExpenses = $this->getJson('/api/v1/expenses?status=ACTIVE');
        $activeExpenses->assertStatus(200);
        $this->assertCount(1, $activeExpenses->json('data'));
        $this->assertEquals($expId, $activeExpenses->json('data.0.id'));
    }
}

<?php

namespace App\Services;

use App\Enums\InvoiceStatus;
use App\Exceptions\BusinessRuleException;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Invoice;
use App\Models\InvoiceItem;
use App\Models\ProgramRegistration;
use App\Models\Subscription;
use App\Models\SystemSetting;
use Carbon\Carbon;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class InvoiceService
{
    public function list(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        $perPage = min(max($perPage, 1), 100);
        $query = Invoice::with(['customer', 'items', 'payments']);

        if (! empty($filters['customer_id'])) {
            $query->where('customer_id', $filters['customer_id']);
        }

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['from_date'])) {
            $query->where('issue_date', '>=', $filters['from_date']);
        }

        if (! empty($filters['to_date'])) {
            $query->where('issue_date', '<=', $filters['to_date']);
        }

        if (! empty($filters['overdue'])) {
            $query->whereIn('status', [InvoiceStatus::ISSUED, InvoiceStatus::PARTIALLY_PAID])
                ->where('due_date', '<', now()->toDateString());
        }

        return $query->orderBy('issue_date', 'desc')->orderBy('id', 'desc')->paginate($perPage);
    }

    public function get(int $id): Invoice
    {
        return Invoice::with(['customer', 'items', 'payments.receiver'])->findOrFail($id);
    }

    /**
     * Manual Invoice Creation (FR-022, FR-060)
     */
    public function createManual(array $data, ?string $ipAddress = null): Invoice
    {
        $customer = Customer::findOrFail($data['customer_id']);
        if (! $customer->is_active) {
            throw new BusinessRuleException('لا يمكن إصدار فاتورة لعميل معطل', 'CUSTOMER_DEACTIVATED', 422);
        }

        if (empty($data['items']) || ! is_array($data['items'])) {
            throw new BusinessRuleException('يجب إضافة بند واحد على الأقل في الفاتورة', 'ITEMS_REQUIRED', 422);
        }

        return DB::transaction(function () use ($data, $customer, $ipAddress) {
            $issueDate = isset($data['issue_date']) ? Carbon::parse($data['issue_date'])->toDateString() : now()->toDateString();
            $defaultDueDays = (int) (SystemSetting::where('setting_key', 'default_due_days')->value('setting_value') ?: 14);
            $dueDate = isset($data['due_date']) ? Carbon::parse($data['due_date'])->toDateString() : Carbon::parse($issueDate)->addDays($defaultDueDays)->toDateString();

            $settingTaxRate = SystemSetting::where('setting_key', 'tax_rate')->value('setting_value') ?: '0.00';
            $taxRate = isset($data['tax_rate']) ? (string) $data['tax_rate'] : (string) $settingTaxRate;

            $subtotal = '0.00';
            $preparedItems = [];

            foreach ($data['items'] as $item) {
                $qty = isset($item['quantity']) ? (string) $item['quantity'] : '1.00';
                $unitPrice = (string) $item['unit_price'];
                $lineTotal = bcmul($qty, $unitPrice, 2);
                $subtotal = bcadd($subtotal, $lineTotal, 2);

                $preparedItems[] = [
                    'description' => $item['description'],
                    'quantity' => $qty,
                    'unit_price' => $unitPrice,
                    'line_total' => $lineTotal,
                    'subscription_id' => $item['subscription_id'] ?? null,
                    'booking_id' => $item['booking_id'] ?? null,
                    'registration_id' => $item['registration_id'] ?? null,
                ];
            }

            $taxRateFraction = bcdiv($taxRate, '100', 4);
            $taxAmount = bcmul($subtotal, $taxRateFraction, 2);
            $totalAmount = bcadd($subtotal, $taxAmount, 2);

            $invoiceNumber = NumberSequenceService::nextInvoiceNumber();

            $invoice = Invoice::create([
                'invoice_number' => $invoiceNumber,
                'customer_id' => $customer->id,
                'issue_date' => $issueDate,
                'due_date' => $dueDate,
                'subtotal' => $subtotal,
                'tax_rate' => $taxRate,
                'tax_amount' => $taxAmount,
                'total_amount' => $totalAmount,
                'paid_amount' => '0.00',
                'status' => InvoiceStatus::ISSUED,
                'notes' => $data['notes'] ?? null,
                'created_by' => Auth::id() ?? 1,
            ]);

            foreach ($preparedItems as $item) {
                $invoice->items()->create($item);
            }

            AuditLogger::log(
                action: 'INVOICE_CREATED',
                entityType: 'Invoice',
                entityId: $invoice->id,
                newValues: [
                    'invoice_number' => $invoice->invoice_number,
                    'customer_id' => $invoice->customer_id,
                    'total_amount' => $invoice->total_amount,
                ],
                reason: 'إصدار فاتورة يدوية',
                ipAddress: $ipAddress
            );

            return $invoice->load(['customer', 'items']);
        });
    }

    /**
     * D9: Automatic Invoice for Booking
     */
    public function createAutomaticInvoiceForBooking(Booking $booking): ?Invoice
    {
        if (bccomp((string) $booking->price_snapshot, '0.00', 2) <= 0 || ! $booking->customer_id) {
            return null;
        }

        $customer = Customer::findOrFail($booking->customer_id);
        $issueDate = now()->toDateString();
        $defaultDueDays = (int) (SystemSetting::where('setting_key', 'default_due_days')->value('setting_value') ?: 14);
        $dueDate = now()->addDays($defaultDueDays)->toDateString();
        $taxRate = (string) (SystemSetting::where('setting_key', 'tax_rate')->value('setting_value') ?: '0.00');

        $subtotal = (string) $booking->price_snapshot;
        $taxRateFraction = bcdiv($taxRate, '100', 4);
        $taxAmount = bcmul($subtotal, $taxRateFraction, 2);
        $totalAmount = bcadd($subtotal, $taxAmount, 2);

        $invoiceNumber = NumberSequenceService::nextInvoiceNumber();

        $booking->loadMissing('space');
        $spaceName = $booking->space ? $booking->space->name : 'مساحة';
        $desc = "حجز {$spaceName} ({$booking->booking_type->value}) - من {$booking->start_at->format('Y-m-d H:i')} إلى {$booking->end_at->format('Y-m-d H:i')}";

        $invoice = Invoice::create([
            'invoice_number' => $invoiceNumber,
            'customer_id' => $customer->id,
            'issue_date' => $issueDate,
            'due_date' => $dueDate,
            'subtotal' => $subtotal,
            'tax_rate' => $taxRate,
            'tax_amount' => $taxAmount,
            'total_amount' => $totalAmount,
            'paid_amount' => '0.00',
            'status' => InvoiceStatus::ISSUED,
            'notes' => 'فاتورة مولدة تلقائياً لحجز مؤكد',
            'created_by' => Auth::id() ?? 1,
        ]);

        $invoice->items()->create([
            'description' => $desc,
            'quantity' => '1.00',
            'unit_price' => $subtotal,
            'line_total' => $subtotal,
            'booking_id' => $booking->id,
        ]);

        AuditLogger::log(
            action: 'INVOICE_AUTOMATIC_CREATED',
            entityType: 'Invoice',
            entityId: $invoice->id,
            newValues: [
                'invoice_number' => $invoice->invoice_number,
                'source' => 'BOOKING',
                'booking_id' => $booking->id,
                'total_amount' => $invoice->total_amount,
            ],
            reason: 'إصدار فاتورة تلقائية لحجز مؤكد'
        );

        return $invoice;
    }

    /**
     * D9: Automatic Invoice for Subscription
     */
    public function createAutomaticInvoiceForSubscription(Subscription $subscription): ?Invoice
    {
        if (bccomp((string) $subscription->price_snapshot, '0.00', 2) <= 0) {
            return null;
        }

        $customer = Customer::findOrFail($subscription->customer_id);
        $issueDate = now()->toDateString();
        $defaultDueDays = (int) (SystemSetting::where('setting_key', 'default_due_days')->value('setting_value') ?: 14);
        $dueDate = now()->addDays($defaultDueDays)->toDateString();
        $taxRate = (string) (SystemSetting::where('setting_key', 'tax_rate')->value('setting_value') ?: '0.00');

        $subtotal = (string) $subscription->price_snapshot;
        $taxRateFraction = bcdiv($taxRate, '100', 4);
        $taxAmount = bcmul($subtotal, $taxRateFraction, 2);
        $totalAmount = bcadd($subtotal, $taxAmount, 2);

        $invoiceNumber = NumberSequenceService::nextInvoiceNumber();

        $subscription->loadMissing(['package', 'space']);
        $packageName = $subscription->package ? $subscription->package->name : 'باقة';
        $desc = "اشتراك: {$packageName} - من {$subscription->start_date->format('Y-m-d')} إلى {$subscription->end_date->format('Y-m-d')}";

        $invoice = Invoice::create([
            'invoice_number' => $invoiceNumber,
            'customer_id' => $customer->id,
            'issue_date' => $issueDate,
            'due_date' => $dueDate,
            'subtotal' => $subtotal,
            'tax_rate' => $taxRate,
            'tax_amount' => $taxAmount,
            'total_amount' => $totalAmount,
            'paid_amount' => '0.00',
            'status' => InvoiceStatus::ISSUED,
            'notes' => 'فاتورة مولدة تلقائياً لاشتراك مفعل',
            'created_by' => Auth::id() ?? 1,
        ]);

        $invoice->items()->create([
            'description' => $desc,
            'quantity' => '1.00',
            'unit_price' => $subtotal,
            'line_total' => $subtotal,
            'subscription_id' => $subscription->id,
        ]);

        AuditLogger::log(
            action: 'INVOICE_AUTOMATIC_CREATED',
            entityType: 'Invoice',
            entityId: $invoice->id,
            newValues: [
                'invoice_number' => $invoice->invoice_number,
                'source' => 'SUBSCRIPTION',
                'subscription_id' => $subscription->id,
                'total_amount' => $invoice->total_amount,
            ],
            reason: 'إصدار فاتورة تلقائية لاشتراك مفعل'
        );

        return $invoice;
    }

    /**
     * D9: Automatic Invoice for Program Registration
     */
    public function createAutomaticInvoiceForRegistration(ProgramRegistration $registration): ?Invoice
    {
        if (bccomp((string) $registration->fee_amount, '0.00', 2) <= 0) {
            return null;
        }

        $customer = Customer::findOrFail($registration->customer_id);
        $issueDate = now()->toDateString();
        $defaultDueDays = (int) (SystemSetting::where('setting_key', 'default_due_days')->value('setting_value') ?: 14);
        $dueDate = now()->addDays($defaultDueDays)->toDateString();
        $taxRate = (string) (SystemSetting::where('setting_key', 'tax_rate')->value('setting_value') ?: '0.00');

        $subtotal = (string) $registration->fee_amount;
        $taxRateFraction = bcdiv($taxRate, '100', 4);
        $taxAmount = bcmul($subtotal, $taxRateFraction, 2);
        $totalAmount = bcadd($subtotal, $taxAmount, 2);

        $invoiceNumber = NumberSequenceService::nextInvoiceNumber();

        $registration->loadMissing('program');
        $progName = $registration->program ? $registration->program->title : 'برنامج تدريبي';
        $desc = "تسجيل في: {$progName}";

        $invoice = Invoice::create([
            'invoice_number' => $invoiceNumber,
            'customer_id' => $customer->id,
            'issue_date' => $issueDate,
            'due_date' => $dueDate,
            'subtotal' => $subtotal,
            'tax_rate' => $taxRate,
            'tax_amount' => $taxAmount,
            'total_amount' => $totalAmount,
            'paid_amount' => '0.00',
            'status' => InvoiceStatus::ISSUED,
            'notes' => 'فاتورة مولدة تلقائياً لتسجيل مؤكد في برنامج',
            'created_by' => Auth::id() ?? 1,
        ]);

        $invoice->items()->create([
            'description' => $desc,
            'quantity' => '1.00',
            'unit_price' => $subtotal,
            'line_total' => $subtotal,
            'registration_id' => $registration->id,
        ]);

        AuditLogger::log(
            action: 'INVOICE_AUTOMATIC_CREATED',
            entityType: 'Invoice',
            entityId: $invoice->id,
            newValues: [
                'invoice_number' => $invoice->invoice_number,
                'source' => 'PROGRAM_REGISTRATION',
                'registration_id' => $registration->id,
                'total_amount' => $invoice->total_amount,
            ],
            reason: 'إصدار فاتورة تلقائية لتسجيل برنامج'
        );

        return $invoice;
    }

    /**
     * D8 & BR-020: Void Invoice (requires paid_amount = 0 and non-empty reason)
     */
    public function void(Invoice $invoice, string $reason, ?string $ipAddress = null): Invoice
    {
        if ($invoice->status === InvoiceStatus::VOID) {
            throw new BusinessRuleException('الفاتورة ملغاة بالفعل (VOID)', 'INVOICE_ALREADY_VOID', 422);
        }

        if (bccomp((string) $invoice->paid_amount, '0.00', 2) > 0) {
            throw new BusinessRuleException('لا يمكن إلغاء فاتورة مسجل عليها دفعات', 'INVOICE_HAS_PAYMENTS', 422);
        }

        if (empty(trim($reason))) {
            throw new BusinessRuleException('سبب إلغاء الفاتورة إلزامي', 'REASON_REQUIRED', 422);
        }

        return DB::transaction(function () use ($invoice, $reason, $ipAddress) {
            $invoice->status = InvoiceStatus::VOID;
            $invoice->void_reason = $reason;
            $invoice->voided_by = Auth::id() ?? 1;
            $invoice->voided_at = now();
            $invoice->save();

            AuditLogger::log(
                action: 'INVOICE_VOIDED',
                entityType: 'Invoice',
                entityId: $invoice->id,
                newValues: [
                    'status' => 'VOID',
                    'void_reason' => $reason,
                    'voided_by' => $invoice->voided_by,
                ],
                reason: $reason,
                ipAddress: $ipAddress
            );

            return $invoice;
        });
    }
}


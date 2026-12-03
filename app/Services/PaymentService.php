<?php

namespace App\Services;

use App\Enums\InvoiceStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentType;
use App\Exceptions\BusinessRuleException;
use App\Models\Invoice;
use App\Models\Payment;
use Carbon\Carbon;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class PaymentService
{
    public function list(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        $perPage = min(max($perPage, 1), 100);
        $query = Payment::with(['invoice.customer', 'receiver']);

        if (! empty($filters['invoice_id'])) {
            $query->where('invoice_id', $filters['invoice_id']);
        }

        if (! empty($filters['customer_id'])) {
            $query->whereHas('invoice', function ($q) use ($filters) {
                $q->where('customer_id', $filters['customer_id']);
            });
        }

        if (! empty($filters['payment_type'])) {
            $query->where('payment_type', $filters['payment_type']);
        }

        if (! empty($filters['from_date'])) {
            $query->where('paid_at', '>=', $filters['from_date']);
        }

        if (! empty($filters['to_date'])) {
            $query->where('paid_at', '<=', $filters['to_date']);
        }

        return $query->orderBy('paid_at', 'desc')->orderBy('id', 'desc')->paginate($perPage);
    }

    public function get(int $id): Payment
    {
        return Payment::with(['invoice.customer', 'receiver'])->findOrFail($id);
    }

    /**
     * Record payment or refund (FR-023, FR-058, BR-008, BR-022, D8)
     */
    public function recordPayment(array $data, ?string $ipAddress = null): Payment
    {
        return DB::transaction(function () use ($data, $ipAddress) {
            // Lock invoice row (NFR-015, AC-021)
            $invoice = Invoice::lockForUpdate()->findOrFail($data['invoice_id']);

            if ($invoice->status === InvoiceStatus::VOID) {
                throw new BusinessRuleException('لا يمكن تسجيل دفعة أو استرداد على فاتورة ملغاة (VOID)', 'INVOICE_VOID', 422);
            }

            $paymentType = PaymentType::from($data['payment_type']);
            $amount = (string) $data['amount'];

            if (bccomp($amount, '0.00', 2) <= 0) {
                throw new BusinessRuleException('مبلغ الدفعة يجب أن يكون أكبر من صفر', 'INVALID_AMOUNT', 422);
            }

            $oldPaidAmount = (string) $invoice->paid_amount;
            $oldStatus = $invoice->status->value;

            if ($paymentType === PaymentType::PAYMENT) {
                $remaining = bcsub((string) $invoice->total_amount, $oldPaidAmount, 2);
                if (bccomp($amount, $remaining, 2) > 0) {
                    throw new BusinessRuleException(
                        "مبلغ الدفعة ({$amount}) يتجاوز المبلغ المتبقي من الفاتورة ({$remaining})",
                        'AMOUNT_EXCEEDS_REMAINING',
                        422
                    );
                }

                $newPaidAmount = bcadd($oldPaidAmount, $amount, 2);
                $newStatus = bccomp($newPaidAmount, (string) $invoice->total_amount, 2) >= 0
                    ? InvoiceStatus::PAID
                    : InvoiceStatus::PARTIALLY_PAID;
            } else {
                // REFUND
                $notes = trim($data['notes'] ?? '');
                if (empty($notes)) {
                    throw new BusinessRuleException('سبب الاسترداد إلزامي في الملاحظات', 'REASON_REQUIRED', 422);
                }

                if (bccomp($amount, $oldPaidAmount, 2) > 0) {
                    throw new BusinessRuleException(
                        "مبلغ الاسترداد ({$amount}) يتجاوز صافي المدفوع ({$oldPaidAmount})",
                        'AMOUNT_EXCEEDS_PAID',
                        422
                    );
                }

                $newPaidAmount = bcsub($oldPaidAmount, $amount, 2);
                $newStatus = bccomp($newPaidAmount, '0.00', 2) === 0
                    ? InvoiceStatus::ISSUED
                    : InvoiceStatus::PARTIALLY_PAID;
            }

            $receiptNumber = NumberSequenceService::nextReceiptNumber();
            $paidAt = isset($data['paid_at']) ? Carbon::parse($data['paid_at']) : now();

            $payment = Payment::create([
                'receipt_number' => $receiptNumber,
                'invoice_id' => $invoice->id,
                'payment_type' => $paymentType,
                'amount' => $amount,
                'payment_method' => $data['payment_method'],
                'reference_no' => $data['reference_no'] ?? null,
                'paid_at' => $paidAt,
                'notes' => $data['notes'] ?? null,
                'received_by' => Auth::id() ?? 1,
            ]);

            $invoice->paid_amount = $newPaidAmount;
            $invoice->status = $newStatus;
            $invoice->save();

            AuditLogger::log(
                action: $paymentType === PaymentType::PAYMENT ? 'PAYMENT_RECORDED' : 'REFUND_RECORDED',
                entityType: 'Payment',
                entityId: $payment->id,
                oldValues: ['paid_amount' => $oldPaidAmount, 'status' => $oldStatus],
                newValues: [
                    'receipt_number' => $payment->receipt_number,
                    'amount' => $payment->amount,
                    'invoice_paid_amount' => $newPaidAmount,
                    'invoice_status' => $newStatus->value,
                ],
                reason: $data['notes'] ?? ($paymentType === PaymentType::PAYMENT ? 'تسجيل دفعة على فاتورة' : 'تسجيل استرداد'),
                ipAddress: $ipAddress
            );

            return $payment->load(['invoice.customer', 'receiver']);
        });
    }
}


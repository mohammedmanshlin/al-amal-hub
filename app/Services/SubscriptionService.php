<?php

namespace App\Services;

use App\Enums\BookingSource;
use App\Enums\BookingStatus;
use App\Enums\BookingType;
use App\Enums\PackageDurationUnit;
use App\Enums\SpaceBookingMode;
use App\Enums\SpaceStatus;
use App\Enums\SubscriptionStatus;
use App\Exceptions\BusinessRuleException;
use App\Models\Booking;
use App\Models\Contract;
use App\Models\Customer;
use App\Models\Package;
use App\Models\Space;
use App\Models\Subscription;
use Carbon\Carbon;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class SubscriptionService
{
    public function __construct(
        protected BookingService $bookingService,
        protected InvoiceService $invoiceService
    ) {}

    public function list(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        $perPage = min(max($perPage, 1), 100);
        $query = Subscription::with(['customer', 'package.service', 'contract', 'space.type']);

        if (! empty($filters['customer_id'])) {
            $query->where('customer_id', $filters['customer_id']);
        }

        if (! empty($filters['package_id'])) {
            $query->where('package_id', $filters['package_id']);
        }

        if (! empty($filters['space_id'])) {
            $query->where('space_id', $filters['space_id']);
        }

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['from_date'])) {
            $query->where('end_date', '>=', $filters['from_date']);
        }

        if (! empty($filters['to_date'])) {
            $query->where('start_date', '<=', $filters['to_date']);
        }

        return $query->orderBy('start_date', 'desc')->orderBy('id', 'desc')->paginate($perPage);
    }

    public function get(int $id): Subscription
    {
        return Subscription::with(['customer', 'package.service', 'contract', 'space.type', 'bookings', 'renewedFrom', 'renewals'])
            ->findOrFail($id);
    }

    /**
     * D12: Create PENDING Subscription
     */
    public function create(array $data, ?string $ipAddress = null): Subscription
    {
        $customer = Customer::findOrFail($data['customer_id']);
        if (! $customer->is_active) {
            throw new BusinessRuleException('لا يمكن إنشاء اشتراك لعميل معطل', 'CUSTOMER_DEACTIVATED', 422);
        }

        $package = Package::with('service')->findOrFail($data['package_id']);
        if (! $package->is_active) {
            throw new BusinessRuleException('الباقة المختارة غير نشطة', 'PACKAGE_INACTIVE', 422);
        }

        // Validate contract customer if contract given
        if (! empty($data['contract_id'])) {
            $contract = Contract::findOrFail($data['contract_id']);
            if ($contract->customer_id !== $customer->id) {
                throw new BusinessRuleException('العقد المحدد لا ينتمي لنفس العميل', 'CONTRACT_CUSTOMER_MISMATCH', 422);
            }
        }

        // Space validations
        if (! empty($data['space_id'])) {
            $space = Space::with('type')->findOrFail($data['space_id']);
            if ($space->status !== SpaceStatus::ACTIVE) {
                throw new BusinessRuleException('المساحة المحددة غير نشطة', 'SPACE_INACTIVE', 422);
            }

            // Duration unit must be DAY, WEEK, or MONTH (BR-003, D12)
            if (! in_array($package->duration_unit, [PackageDurationUnit::DAY, PackageDurationUnit::WEEK, PackageDurationUnit::MONTH], true)) {
                throw new BusinessRuleException('الاشتراك المرتبط بمساحة يدعم باقات اليوم والأسبوع والشهر فقط', 'INVALID_PACKAGE_UNIT_FOR_SPACE', 422);
            }

            // Package service must equal space service
            if ($package->service_id !== $space->service_id) {
                throw new BusinessRuleException('خدمة الباقة يجب أن تطابق خدمة المساحة', 'SERVICE_MISMATCH', 422);
            }

            $seats = (int) ($data['seats'] ?? 1);
            if ($space->type->booking_mode === SpaceBookingMode::EXCLUSIVE) {
                $seats = 1;
            } elseif ($seats < 1 || $seats > $space->capacity) {
                throw new BusinessRuleException("عدد المقاعد يجب أن يكون بين 1 وسعة المساحة ({$space->capacity})", 'INVALID_SEATS', 422);
            }
        } else {
            $seats = 1;
        }

        // Calculate end_date via D4
        $startDate = Carbon::parse($data['start_date'])->startOfDay();
        $endDate = BookingService::periodEnd($startDate, $package->duration_unit->value, (int) $package->duration_count);

        return DB::transaction(function () use ($data, $customer, $package, $startDate, $endDate, $seats, $ipAddress) {
            $subscription = Subscription::create([
                'customer_id' => $customer->id,
                'package_id' => $package->id,
                'contract_id' => $data['contract_id'] ?? null,
                'space_id' => $data['space_id'] ?? null,
                'seats' => $seats,
                'start_date' => $startDate->toDateString(),
                'end_date' => $endDate->toDateString(),
                'status' => SubscriptionStatus::PENDING,
                'price_snapshot' => $package->price,
                'renewed_from_id' => $data['renewed_from_id'] ?? null,
                'created_by' => Auth::id() ?? 1,
            ]);

            AuditLogger::log(
                action: 'SUBSCRIPTION_CREATED',
                entityType: 'Subscription',
                entityId: $subscription->id,
                newValues: [
                    'customer_id' => $subscription->customer_id,
                    'package_id' => $subscription->package_id,
                    'start_date' => $subscription->start_date->toDateString(),
                    'end_date' => $subscription->end_date->toDateString(),
                    'price' => $subscription->price_snapshot,
                ],
                reason: 'إنشاء اشتراك جديد بحالة PENDING',
                ipAddress: $ipAddress
            );

            return $subscription->load(['customer', 'package', 'space', 'contract']);
        });
    }

    /**
     * D12: Update PENDING Subscription
     */
    public function update(Subscription $subscription, array $data, ?string $ipAddress = null): Subscription
    {
        if ($subscription->status !== SubscriptionStatus::PENDING) {
            throw new BusinessRuleException('لا يمكن تعديل اشتراك إلا في حالة PENDING', 'INVALID_TRANSITION', 422);
        }

        return DB::transaction(function () use ($subscription, $data, $ipAddress) {
            $startDate = isset($data['start_date']) ? Carbon::parse($data['start_date'])->startOfDay() : $subscription->start_date;
            $package = $subscription->package;
            $endDate = BookingService::periodEnd($startDate, $package->duration_unit->value, (int) $package->duration_count);

            $oldValues = $subscription->only(['space_id', 'contract_id', 'seats', 'start_date', 'end_date']);

            $subscription->update([
                'space_id' => array_key_exists('space_id', $data) ? $data['space_id'] : $subscription->space_id,
                'contract_id' => array_key_exists('contract_id', $data) ? $data['contract_id'] : $subscription->contract_id,
                'seats' => $data['seats'] ?? $subscription->seats,
                'start_date' => $startDate->toDateString(),
                'end_date' => $endDate->toDateString(),
            ]);

            AuditLogger::log(
                action: 'SUBSCRIPTION_UPDATED',
                entityType: 'Subscription',
                entityId: $subscription->id,
                oldValues: $oldValues,
                newValues: $subscription->only(['space_id', 'contract_id', 'seats', 'start_date', 'end_date']),
                reason: 'تحديث بيانات الاشتراك',
                ipAddress: $ipAddress
            );

            return $subscription->load(['customer', 'package', 'space', 'contract']);
        });
    }

    /**
     * D12: Activate Subscription -> checks D3, creates D6 generated booking, creates D9 automatic invoice
     */
    public function activate(Subscription $subscription, ?string $ipAddress = null): Subscription
    {
        if ($subscription->status !== SubscriptionStatus::PENDING) {
            throw new BusinessRuleException('لا يمكن تفعيل اشتراك غير معلق (PENDING)', 'INVALID_TRANSITION', 422);
        }

        if (! $subscription->customer->is_active) {
            throw new BusinessRuleException('لا يمكن تفعيل اشتراك لعميل معطل', 'CUSTOMER_DEACTIVATED', 422);
        }

        return DB::transaction(function () use ($subscription, $ipAddress) {
            // If space is linked, run D3 capacity check and create generated booking (D6)
            if ($subscription->space_id) {
                $space = Space::with('type')->lockForUpdate()->findOrFail($subscription->space_id);
                if ($space->status !== SpaceStatus::ACTIVE) {
                    throw new BusinessRuleException('لا يمكن تفعيل اشتراك على مساحة غير نشطة (ACTIVE)', 'SPACE_INACTIVE', 422);
                }

                $startAt = $subscription->start_date->copy()->startOfDay();
                $endAt = $subscription->end_date->copy()->addDay()->startOfDay();

                $check = $this->bookingService->checkCapacityConflict(
                    $space,
                    $startAt,
                    $endAt,
                    $subscription->seats
                );

                if ($check['has_conflict']) {
                    throw new BusinessRuleException(
                        'تعارض في سعة المساحة: ' . $check['reason'],
                        'BOOKING_CONFLICT',
                        409,
                        ['conflicts' => $check['conflicts']]
                    );
                }

                $bookingType = match ($subscription->package->duration_unit) {
                    PackageDurationUnit::DAY => BookingType::DAILY,
                    PackageDurationUnit::WEEK => BookingType::WEEKLY,
                    PackageDurationUnit::MONTH => BookingType::MONTHLY,
                    default => BookingType::DAILY,
                };

                // D6: Generated booking
                Booking::create([
                    'space_id' => $space->id,
                    'customer_id' => $subscription->customer_id,
                    'source' => BookingSource::SUBSCRIPTION,
                    'subscription_id' => $subscription->id,
                    'program_session_id' => null,
                    'package_id' => $subscription->package_id,
                    'booking_type' => $bookingType,
                    'units' => $subscription->package->duration_count,
                    'start_at' => $startAt,
                    'end_at' => $endAt,
                    'seats' => $subscription->seats,
                    'status' => BookingStatus::CONFIRMED,
                    'price_snapshot' => '0.00',
                    'notes' => 'حجز مولد تلقائياً من اشتراك مفعل',
                    'confirmed_by' => Auth::id() ?? 1,
                    'confirmed_at' => now(),
                    'created_by' => Auth::id() ?? 1,
                ]);
            }

            $subscription->status = SubscriptionStatus::ACTIVE;
            $subscription->save();

            AuditLogger::log(
                action: 'SUBSCRIPTION_ACTIVATED',
                entityType: 'Subscription',
                entityId: $subscription->id,
                newValues: ['status' => 'ACTIVE'],
                reason: 'تفعيل الاشتراك',
                ipAddress: $ipAddress
            );

            // D9: Automatic Invoice if price > 0
            if (bccomp((string) $subscription->price_snapshot, '0.00', 2) > 0) {
                $this->invoiceService->createAutomaticInvoiceForSubscription($subscription);
            }

            return $subscription->load(['customer', 'package', 'space', 'bookings']);
        });
    }

    /**
     * D12: Suspend Subscription -> cancels generated booking
     */
    public function suspend(Subscription $subscription, ?string $ipAddress = null): Subscription
    {
        if ($subscription->status !== SubscriptionStatus::ACTIVE) {
            throw new BusinessRuleException('لا يمكن إيقاف اشتراك غير نشط (ACTIVE)', 'INVALID_TRANSITION', 422);
        }

        return DB::transaction(function () use ($subscription, $ipAddress) {
            // Cancel generated booking to free space
            $bookings = Booking::where('subscription_id', $subscription->id)
                ->where('status', BookingStatus::CONFIRMED)
                ->get();

            foreach ($bookings as $booking) {
                $this->bookingService->cancel($booking, 'إيقاف الاشتراك المرتبط', $ipAddress, allowManaged: true);
            }

            $subscription->status = SubscriptionStatus::SUSPENDED;
            $subscription->save();

            AuditLogger::log(
                action: 'SUBSCRIPTION_SUSPENDED',
                entityType: 'Subscription',
                entityId: $subscription->id,
                newValues: ['status' => 'SUSPENDED'],
                reason: 'إيقاف الاشتراك مؤقتاً',
                ipAddress: $ipAddress
            );

            return $subscription->load(['customer', 'package', 'space', 'bookings']);
        });
    }

    /**
     * D12: Reactivate Subscription -> re-runs D3 check and re-creates booking
     */
    public function reactivate(Subscription $subscription, ?string $ipAddress = null): Subscription
    {
        if ($subscription->status !== SubscriptionStatus::SUSPENDED) {
            throw new BusinessRuleException('لا يمكن إعادة تفعيل اشتراك غير موقوف (SUSPENDED)', 'INVALID_TRANSITION', 422);
        }

        return DB::transaction(function () use ($subscription, $ipAddress) {
            if ($subscription->space_id) {
                $space = Space::with('type')->lockForUpdate()->findOrFail($subscription->space_id);
                if ($space->status !== SpaceStatus::ACTIVE) {
                    throw new BusinessRuleException('المساحة المحددة غير نشطة', 'SPACE_INACTIVE', 422);
                }

                $startAt = now()->gt($subscription->start_date) ? now() : $subscription->start_date->copy()->startOfDay();
                $endAt = $subscription->end_date->copy()->addDay()->startOfDay();

                $check = $this->bookingService->checkCapacityConflict(
                    $space,
                    $startAt,
                    $endAt,
                    $subscription->seats
                );

                if ($check['has_conflict']) {
                    throw new BusinessRuleException(
                        'تعارض في سعة المساحة: ' . $check['reason'],
                        'BOOKING_CONFLICT',
                        409,
                        ['conflicts' => $check['conflicts']]
                    );
                }

                $bookingType = match ($subscription->package->duration_unit) {
                    PackageDurationUnit::DAY => BookingType::DAILY,
                    PackageDurationUnit::WEEK => BookingType::WEEKLY,
                    PackageDurationUnit::MONTH => BookingType::MONTHLY,
                    default => BookingType::DAILY,
                };

                Booking::create([
                    'space_id' => $space->id,
                    'customer_id' => $subscription->customer_id,
                    'source' => BookingSource::SUBSCRIPTION,
                    'subscription_id' => $subscription->id,
                    'program_session_id' => null,
                    'package_id' => $subscription->package_id,
                    'booking_type' => $bookingType,
                    'units' => $subscription->package->duration_count,
                    'start_at' => $startAt,
                    'end_at' => $endAt,
                    'seats' => $subscription->seats,
                    'status' => BookingStatus::CONFIRMED,
                    'price_snapshot' => '0.00',
                    'notes' => 'حجز مولد تلقائياً عند إعادة تفعيل الاشتراك',
                    'confirmed_by' => Auth::id() ?? 1,
                    'confirmed_at' => now(),
                    'created_by' => Auth::id() ?? 1,
                ]);
            }

            $subscription->status = SubscriptionStatus::ACTIVE;
            $subscription->save();

            AuditLogger::log(
                action: 'SUBSCRIPTION_REACTIVATED',
                entityType: 'Subscription',
                entityId: $subscription->id,
                newValues: ['status' => 'ACTIVE'],
                reason: 'إعادة تفعيل الاشتراك',
                ipAddress: $ipAddress
            );

            return $subscription->load(['customer', 'package', 'space', 'bookings']);
        });
    }

    /**
     * D12 & BR-031: Cancel Subscription
     */
    public function cancel(Subscription $subscription, string $reason, ?string $ipAddress = null): array
    {
        if (in_array($subscription->status, [SubscriptionStatus::EXPIRED, SubscriptionStatus::CANCELLED], true)) {
            throw new BusinessRuleException('لا يمكن إلغاء اشتراك منتهي أو ملغي', 'INVALID_TRANSITION', 422);
        }

        if (empty(trim($reason))) {
            throw new BusinessRuleException('سبب الإلغاء إلزامي', 'REASON_REQUIRED', 422);
        }

        $warnings = [];

        // BR-031: Warn if there is an open invoice
        $openInvoices = DB::table('invoices')
            ->join('invoice_items', 'invoices.id', '=', 'invoice_items.invoice_id')
            ->where('invoice_items.subscription_id', $subscription->id)
            ->whereIn('invoices.status', ['ISSUED', 'PARTIALLY_PAID'])
            ->select('invoices.invoice_number')
            ->get();

        foreach ($openInvoices as $inv) {
            $warnings[] = "تنبيه: توجد فاتورة مفتوحة مرتبطة بهذا الاشتراك ({$inv->invoice_number}) ولن تُعدَّل أو تُلغى تلقائياً";
        }

        $subscription = DB::transaction(function () use ($subscription, $reason, $ipAddress) {
            // Cancel generated booking
            $bookings = Booking::where('subscription_id', $subscription->id)
                ->where('status', BookingStatus::CONFIRMED)
                ->get();

            foreach ($bookings as $booking) {
                $this->bookingService->cancel($booking, 'إلغاء الاشتراك المرتبط: ' . $reason, $ipAddress, allowManaged: true);
            }

            $subscription->status = SubscriptionStatus::CANCELLED;
            $subscription->cancel_reason = $reason;
            $subscription->save();

            AuditLogger::log(
                action: 'SUBSCRIPTION_CANCELLED',
                entityType: 'Subscription',
                entityId: $subscription->id,
                newValues: ['status' => 'CANCELLED', 'cancel_reason' => $reason],
                reason: $reason,
                ipAddress: $ipAddress
            );

            return $subscription;
        });

        return [
            'subscription' => $subscription->load(['customer', 'package', 'space']),
            'warnings' => $warnings,
        ];
    }

    /**
     * D12: Renew Subscription (source ACTIVE or EXPIRED)
     */
    public function renew(Subscription $subscription, ?string $explicitStartDate = null, ?string $ipAddress = null): Subscription
    {
        if (! in_array($subscription->status, [SubscriptionStatus::ACTIVE, SubscriptionStatus::EXPIRED], true)) {
            throw new BusinessRuleException('يمكن التجديد فقط للاشتراكات النشطة (ACTIVE) أو المنتهية (EXPIRED)', 'INVALID_TRANSITION', 422);
        }

        $package = $subscription->package;
        if (! $package->is_active) {
            throw new BusinessRuleException('الباقة الحالية غير نشطة، يرجى إنشاء اشتراك جديد بباقة نشطة', 'PACKAGE_INACTIVE', 422);
        }

        $startDate = $explicitStartDate
            ? Carbon::parse($explicitStartDate)->startOfDay()
            : $subscription->end_date->copy()->addDay()->startOfDay();

        $endDate = BookingService::periodEnd($startDate, $package->duration_unit->value, (int) $package->duration_count);

        return DB::transaction(function () use ($subscription, $package, $startDate, $endDate, $ipAddress) {
            $newSubscription = Subscription::create([
                'customer_id' => $subscription->customer_id,
                'package_id' => $package->id,
                'contract_id' => $subscription->contract_id,
                'space_id' => $subscription->space_id,
                'seats' => $subscription->seats,
                'start_date' => $startDate->toDateString(),
                'end_date' => $endDate->toDateString(),
                'status' => SubscriptionStatus::PENDING,
                'price_snapshot' => $package->price, // BR-029: Uses current package price
                'renewed_from_id' => $subscription->id,
                'created_by' => Auth::id() ?? 1,
            ]);

            AuditLogger::log(
                action: 'SUBSCRIPTION_RENEWED',
                entityType: 'Subscription',
                entityId: $newSubscription->id,
                newValues: [
                    'renewed_from_id' => $subscription->id,
                    'start_date' => $newSubscription->start_date->toDateString(),
                    'end_date' => $newSubscription->end_date->toDateString(),
                    'price' => $newSubscription->price_snapshot,
                ],
                reason: 'تجديد الاشتراك',
                ipAddress: $ipAddress
            );

            return $newSubscription->load(['customer', 'package', 'space', 'renewedFrom']);
        });
    }
}


<?php

namespace App\Services;

use App\Enums\BookingSource;
use App\Enums\BookingStatus;
use App\Enums\BookingType;
use App\Enums\PackageDurationUnit;
use App\Enums\SpaceBookingMode;
use App\Enums\SpaceStatus;
use App\Exceptions\BusinessRuleException;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Package;
use App\Models\Space;
use Carbon\Carbon;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class BookingService
{
    /**
     * D4: Period helper periodEnd(start, unit, n) - inclusive end date
     */
    public static function periodEnd(Carbon $start, string $unit, int $n = 1): Carbon
    {
        $unit = strtoupper($unit);

        return match ($unit) {
            'DAY', 'DAILY' => $start->copy()->addDays($n - 1),
            'WEEK', 'WEEKLY' => $start->copy()->addDays(7 * $n - 1),
            'MONTH', 'MONTHLY' => $start->copy()->subDay()->addMonthsNoOverflow($n),
            default => $start->copy(),
        };
    }

    /**
     * D3: Exact Capacity Check (BR-017)
     */
    public function checkCapacityConflict(
        Space $space,
        Carbon $startAt,
        Carbon $endAt,
        int $requestedSeats = 1,
        ?int $excludeBookingId = null
    ): array {
        if ($space->status !== SpaceStatus::ACTIVE) {
            return [
                'has_conflict' => true,
                'reason' => 'المساحة ليست بحالة نشطة (ACTIVE)',
                'conflicts' => [],
                'max_occupied_seats' => 0,
            ];
        }

        // Query overlapping CONFIRMED bookings
        $query = Booking::where('space_id', $space->id)
            ->where('status', BookingStatus::CONFIRMED)
            ->where('start_at', '<', $endAt)
            ->where('end_at', '>', $startAt);

        if ($excludeBookingId) {
            $query->where('id', '!=', $excludeBookingId);
        }

        $overlapping = $query->get();

        $bookingMode = $space->type->booking_mode;

        // EXCLUSIVE: any hit is a conflict
        if ($bookingMode === SpaceBookingMode::EXCLUSIVE) {
            if ($overlapping->isNotEmpty()) {
                return [
                    'has_conflict' => true,
                    'reason' => 'المساحة مخصصة بالكامل (EXCLUSIVE) ومحجوزة في هذه الفترة',
                    'conflicts' => $overlapping->toArray(),
                    'max_occupied_seats' => 1,
                ];
            }

            return [
                'has_conflict' => false,
                'reason' => null,
                'conflicts' => [],
                'max_occupied_seats' => 0,
            ];
        }

        // PER_SEAT: Exact event-based capacity check (D3)
        // Build +seats / -seats events clipped to the requested window [startAt, endAt]
        $events = [];

        foreach ($overlapping as $booking) {
            // Clip start to window
            $evStart = $booking->start_at->lt($startAt) ? $startAt->copy() : $booking->start_at->copy();
            // Clip end to window
            $evEnd = $booking->end_at->gt($endAt) ? $endAt->copy() : $booking->end_at->copy();

            $events[] = [
                'time' => $evStart->timestamp,
                'type' => 'start',
                'seats' => $booking->seats,
                'booking_id' => $booking->id,
            ];

            $events[] = [
                'time' => $evEnd->timestamp,
                'type' => 'end',
                'seats' => -$booking->seats,
                'booking_id' => $booking->id,
            ];
        }

        // Sort events by time with end-events before start-events at equal timestamps (D3)
        usort($events, function ($a, $b) {
            if ($a['time'] === $b['time']) {
                if ($a['type'] === 'end' && $b['type'] === 'start') {
                    return -1;
                }
                if ($a['type'] === 'start' && $b['type'] === 'end') {
                    return 1;
                }
                return 0;
            }
            return $a['time'] <=> $b['time'];
        });

        // Running total starts at requested seats
        $runningTotal = $requestedSeats;
        $maxSeatsSeen = $runningTotal;

        if ($runningTotal > $space->capacity) {
            return [
                'has_conflict' => true,
                'reason' => "عدد المقاعد المطلوبة ({$requestedSeats}) يتجاوز سعة المساحة ({$space->capacity})",
                'conflicts' => $overlapping->toArray(),
                'max_occupied_seats' => $runningTotal,
            ];
        }

        foreach ($events as $event) {
            $runningTotal += $event['seats'];
            if ($runningTotal > $maxSeatsSeen) {
                $maxSeatsSeen = $runningTotal;
            }

            if ($runningTotal > $space->capacity) {
                return [
                    'has_conflict' => true,
                    'reason' => "يتجاوز مجموع المقاعد المحجوزة سعة المساحة ({$space->capacity}) عند التوقيت " . date('Y-m-d H:i:s', $event['time']),
                    'conflicts' => $overlapping->toArray(),
                    'max_occupied_seats' => $maxSeatsSeen,
                ];
            }
        }

        return [
            'has_conflict' => false,
            'reason' => null,
            'conflicts' => [],
            'max_occupied_seats' => $maxSeatsSeen - $requestedSeats,
        ];
    }

    public function list(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        $perPage = min(max($perPage, 1), 100);
        $query = Booking::with(['space.type', 'customer', 'subscription', 'package']);

        if (! empty($filters['space_id'])) {
            $query->where('space_id', $filters['space_id']);
        }

        if (! empty($filters['customer_id'])) {
            $query->where('customer_id', $filters['customer_id']);
        }

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['source'])) {
            $query->where('source', $filters['source']);
        }

        if (! empty($filters['from_date'])) {
            $query->where('end_at', '>=', $filters['from_date']);
        }

        if (! empty($filters['to_date'])) {
            $query->where('start_at', '<=', $filters['to_date']);
        }

        return $query->orderBy('start_at', 'desc')->paginate($perPage);
    }

    /**
     * D5: Booking creation
     */
    public function create(array $data, ?string $ipAddress = null): array
    {
        $space = Space::with('type')->findOrFail($data['space_id']);
        $bookingType = BookingType::from($data['booking_type']);
        $warnings = [];

        // Calculate dates & units
        if ($bookingType === BookingType::HOURLY) {
            $startAt = Carbon::parse($data['start_at']);
            $endAt = Carbon::parse($data['end_at']);

            if ($endAt->lte($startAt)) {
                throw new BusinessRuleException('تاريخ ووقت النهاية يجب أن يكون بعد البداية', 'INVALID_DATES', 422);
            }

            $diffHours = $startAt->floatDiffInHours($endAt);
            $units = (int) ceil($diffHours);
            if ($units < 1) {
                $units = 1;
            }
        } else {
            $startDate = Carbon::parse($data['start_date'])->startOfDay();
            $units = (int) ($data['units'] ?? 1);
            if ($units < 1) {
                throw new BusinessRuleException('عدد الوحدات يجب أن يكون 1 على الأقل', 'INVALID_UNITS', 422);
            }

            $unitStr = match ($bookingType) {
                BookingType::DAILY => 'DAY',
                BookingType::WEEKLY => 'WEEK',
                BookingType::MONTHLY => 'MONTH',
            };

            $periodEnd = self::periodEnd($startDate, $unitStr, $units);
            $startAt = $startDate->copy();
            // Booking end_at for DAILY/WEEKLY/MONTHLY = periodEnd + 1 day at 00:00 (D4)
            $endAt = $periodEnd->copy()->addDay()->startOfDay();
        }

        if ($startAt->isPast()) {
            $warnings[] = 'تم إنشاء الحجز بتاريخ ووقت سابق';
        }

        // Seats rule: EXCLUSIVE -> seats = 1; PER_SEAT -> 1 <= seats <= capacity
        if ($space->type->booking_mode === SpaceBookingMode::EXCLUSIVE) {
            $seats = 1;
        } else {
            $seats = (int) ($data['seats'] ?? 1);
            if ($seats < 1 || $seats > $space->capacity) {
                throw new BusinessRuleException("عدد المقاعد يجب أن يكون بين 1 وسعة المساحة ({$space->capacity})", 'INVALID_SEATS', 422);
            }
        }

        // Price calculation (FR-055)
        $price = '0.00';
        $packageId = null;

        if ($space->service_id) {
            $matchingDurationUnit = match ($bookingType) {
                BookingType::HOURLY => PackageDurationUnit::HOUR,
                BookingType::DAILY => PackageDurationUnit::DAY,
                BookingType::WEEKLY => PackageDurationUnit::WEEK,
                BookingType::MONTHLY => PackageDurationUnit::MONTH,
            };

            $package = Package::where('service_id', $space->service_id)
                ->where('duration_unit', $matchingDurationUnit)
                ->where('duration_count', 1)
                ->where('is_active', true)
                ->first();

            if ($package) {
                $packageId = $package->id;
                $multiplier = $space->type->booking_mode === SpaceBookingMode::PER_SEAT ? $seats : 1;
                $totalDec = bcmul((string) $package->price, (string) ($units * $multiplier), 2);
                $price = $totalDec;
            } else {
                $warnings[] = 'لم يتم العثور على باقة مطابقة لخدمة المساحة، تم تحديد السعر كـ 0';
            }
        } else {
            $warnings[] = 'المساحة غير مرتبطة بخدمة، تم تحديد السعر كـ 0';
        }

        // BR-006: If price > 0, customer is required!
        if (bccomp($price, '0', 2) > 0 && empty($data['customer_id'])) {
            throw new BusinessRuleException('العميل مطلوب للحجز ذو السعر الأكبر من صفر', 'CUSTOMER_REQUIRED_FOR_PRICED_BOOKING', 422);
        }

        if (! empty($data['customer_id'])) {
            $customer = Customer::findOrFail($data['customer_id']);
            if (! $customer->is_active) {
                throw new BusinessRuleException('لا يمكن إنشاء حجز لعميل معطل', 'CUSTOMER_DEACTIVATED', 422);
            }
        }

        $booking = DB::transaction(function () use ($data, $space, $bookingType, $units, $startAt, $endAt, $seats, $price, $packageId, $ipAddress) {
            $booking = Booking::create([
                'space_id' => $space->id,
                'customer_id' => $data['customer_id'] ?? null,
                'source' => BookingSource::MANUAL,
                'subscription_id' => null,
                'program_session_id' => null,
                'package_id' => $packageId,
                'booking_type' => $bookingType,
                'units' => $units,
                'start_at' => $startAt,
                'end_at' => $endAt,
                'seats' => $seats,
                'status' => BookingStatus::PENDING,
                'price_snapshot' => $price,
                'notes' => $data['notes'] ?? null,
                'created_by' => Auth::id() ?? 1,
            ]);

            AuditLogger::log(
                action: 'BOOKING_CREATED',
                entityType: 'Booking',
                entityId: $booking->id,
                newValues: [
                    'space_id' => $booking->space_id,
                    'start_at' => $booking->start_at->toDateTimeString(),
                    'end_at' => $booking->end_at->toDateTimeString(),
                    'seats' => $booking->seats,
                    'price' => $booking->price_snapshot,
                ],
                reason: 'إنشاء حجز جديد بحالة PENDING',
                ipAddress: $ipAddress
            );

            return $booking;
        });

        return [
            'booking' => $booking->load(['space', 'customer', 'package']),
            'warnings' => $warnings,
        ];
    }

    /**
     * Update booking (MANUAL only, PENDING or CONFIRMED re-checks D3)
     */
    public function update(Booking $booking, array $data, ?string $ipAddress = null): array
    {
        // BR-030: Cannot directly edit generated bookings
        if ($booking->source !== BookingSource::MANUAL) {
            throw new BusinessRuleException('لا يمكن تعديل الحجز المولد من مصدر خارجي مباشرة', 'BOOKING_MANAGED_BY_SOURCE', 422);
        }

        if (in_array($booking->status, [BookingStatus::CANCELLED, BookingStatus::REJECTED], true)) {
            throw new BusinessRuleException('لا يمكن تعديل حجز ملغي أو مرفوض', 'INVALID_TRANSITION', 422);
        }

        $spaceId = $data['space_id'] ?? $booking->space_id;
        $startAt = isset($data['start_at']) ? Carbon::parse($data['start_at']) : $booking->start_at;
        $endAt = isset($data['end_at']) ? Carbon::parse($data['end_at']) : $booking->end_at;
        $seats = $data['seats'] ?? $booking->seats;

        return DB::transaction(function () use ($booking, $spaceId, $startAt, $endAt, $seats, $data, $ipAddress) {
            $space = Space::with('type')->lockForUpdate()->findOrFail($spaceId);

            // If booking is CONFIRMED, re-run capacity check (BR-005)
            if ($booking->status === BookingStatus::CONFIRMED) {
                $check = $this->checkCapacityConflict($space, $startAt, $endAt, $seats, $booking->id);
                if ($check['has_conflict']) {
                    throw new BusinessRuleException(
                        'تعارض في الحجز: ' . $check['reason'],
                        'BOOKING_CONFLICT',
                        409,
                        ['conflicts' => $check['conflicts']]
                    );
                }
            }

            $oldValues = $booking->only(['space_id', 'start_at', 'end_at', 'seats', 'notes']);

            $booking->update([
                'space_id' => $spaceId,
                'start_at' => $startAt,
                'end_at' => $endAt,
                'seats' => $seats,
                'notes' => array_key_exists('notes', $data) ? $data['notes'] : $booking->notes,
            ]);

            AuditLogger::log(
                action: 'BOOKING_UPDATED',
                entityType: 'Booking',
                entityId: $booking->id,
                oldValues: $oldValues,
                newValues: $booking->only(['space_id', 'start_at', 'end_at', 'seats', 'notes']),
                reason: 'تحديث بيانات الحجز',
                ipAddress: $ipAddress
            );

            return [
                'booking' => $booking->load(['space', 'customer']),
            ];
        });
    }

    /**
     * Confirm booking (D3 inside transaction with lockForUpdate on space)
     */
    public function confirm(Booking $booking, ?string $ipAddress = null): Booking
    {
        if ($booking->status !== BookingStatus::PENDING) {
            throw new BusinessRuleException('لا يمكن تأكيد حجز غير معلق (PENDING)', 'INVALID_TRANSITION', 422);
        }

        // BR-006: Priced booking requires customer before confirmation
        if (bccomp((string) $booking->price_snapshot, '0', 2) > 0 && ! $booking->customer_id) {
            throw new BusinessRuleException('لا يمكن تأكيد حجز بسعر أكبر من صفر بدون عميل', 'CUSTOMER_REQUIRED_FOR_PRICED_BOOKING', 422);
        }

        return DB::transaction(function () use ($booking, $ipAddress) {
            // Lock space row (NFR-015, D3)
            $space = Space::with('type')->lockForUpdate()->findOrFail($booking->space_id);

            if ($space->status !== SpaceStatus::ACTIVE) {
                throw new BusinessRuleException('لا يمكن تأكيد حجز على مساحة غير نشطة (ACTIVE)', 'SPACE_INACTIVE', 422);
            }

            // D3 Capacity Check
            $check = $this->checkCapacityConflict(
                $space,
                $booking->start_at,
                $booking->end_at,
                $booking->seats,
                $booking->id
            );

            if ($check['has_conflict']) {
                throw new BusinessRuleException(
                    'تعارض في الحجز: ' . $check['reason'],
                    'BOOKING_CONFLICT',
                    409,
                    ['conflicts' => $check['conflicts']]
                );
            }

            $booking->status = BookingStatus::CONFIRMED;
            $booking->confirmed_by = Auth::id() ?? 1;
            $booking->confirmed_at = now();
            $booking->save();

            AuditLogger::log(
                action: 'BOOKING_CONFIRMED',
                entityType: 'Booking',
                entityId: $booking->id,
                newValues: [
                    'status' => 'CONFIRMED',
                    'confirmed_by' => $booking->confirmed_by,
                    'confirmed_at' => $booking->confirmed_at->toDateTimeString(),
                ],
                reason: 'تأكيد الحجز',
                ipAddress: $ipAddress
            );

            // D9: Automatic Invoice if manual booking price > 0
            if ($booking->source === BookingSource::MANUAL && bccomp((string) $booking->price_snapshot, '0', 2) > 0) {
                if (class_exists(InvoiceService::class)) {
                    app(InvoiceService::class)->createAutomaticInvoiceForBooking($booking);
                }
            }

            return $booking;
        });
    }

    /**
     * Reject booking (requires non-empty reason)
     */
    public function reject(Booking $booking, string $reason, ?string $ipAddress = null): Booking
    {
        if ($booking->status !== BookingStatus::PENDING) {
            throw new BusinessRuleException('لا يمكن رفض حجز غير معلق (PENDING)', 'INVALID_TRANSITION', 422);
        }

        if (empty(trim($reason))) {
            throw new BusinessRuleException('سبب الرفض إلزامي', 'REASON_REQUIRED', 422);
        }

        return DB::transaction(function () use ($booking, $reason, $ipAddress) {
            $booking->status = BookingStatus::REJECTED;
            $booking->cancel_reason = $reason;
            $booking->save();

            AuditLogger::log(
                action: 'BOOKING_REJECTED',
                entityType: 'Booking',
                entityId: $booking->id,
                newValues: ['status' => 'REJECTED', 'cancel_reason' => $reason],
                reason: $reason,
                ipAddress: $ipAddress
            );

            return $booking;
        });
    }

    /**
     * Cancel booking (requires non-empty reason)
     */
    public function cancel(Booking $booking, string $reason, ?string $ipAddress = null, bool $allowManaged = false): Booking
    {
        // BR-030: Managed bookings cannot be cancelled directly by user
        if (! $allowManaged && $booking->source !== BookingSource::MANUAL) {
            throw new BusinessRuleException('لا يمكن إلغاء الحجز المولد من مصدر خارجي مباشرة', 'BOOKING_MANAGED_BY_SOURCE', 422);
        }

        if (! in_array($booking->status, [BookingStatus::PENDING, BookingStatus::CONFIRMED], true)) {
            throw new BusinessRuleException('لا يمكن إلغاء هذا الحجز في حالته الحالية', 'INVALID_TRANSITION', 422);
        }

        if (empty(trim($reason))) {
            throw new BusinessRuleException('سبب الإلغاء إلزامي', 'REASON_REQUIRED', 422);
        }

        return DB::transaction(function () use ($booking, $reason, $ipAddress) {
            $oldStatus = $booking->status->value;

            $booking->status = BookingStatus::CANCELLED;
            $booking->cancel_reason = $reason;
            $booking->save();

            AuditLogger::log(
                action: 'BOOKING_CANCELLED',
                entityType: 'Booking',
                entityId: $booking->id,
                oldValues: ['status' => $oldStatus],
                newValues: ['status' => 'CANCELLED', 'cancel_reason' => $reason],
                reason: $reason,
                ipAddress: $ipAddress
            );

            return $booking;
        });
    }
}

<?php

namespace App\Services;

use App\Enums\BookingSource;
use App\Enums\BookingStatus;
use App\Enums\BookingType;
use App\Enums\ProgramSessionStatus;
use App\Enums\ProgramStatus;
use App\Enums\RegistrationStatus;
use App\Enums\SpaceBookingMode;
use App\Enums\SpaceStatus;
use App\Exceptions\BusinessRuleException;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\Program;
use App\Models\ProgramRegistration;
use App\Models\ProgramSession;
use App\Models\SessionAttendance;
use App\Models\Space;
use Carbon\Carbon;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class ProgramService
{
    public function __construct(
        protected BookingService $bookingService,
        protected InvoiceService $invoiceService
    ) {}

    // --- Programs ---

    public function listPrograms(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        $perPage = min(max($perPage, 1), 100);
        $query = Program::with(['sessions', 'registrations']);

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['program_type'])) {
            $query->where('program_type', $filters['program_type']);
        }

        if (! empty($filters['from_date'])) {
            $query->where('end_date', '>=', $filters['from_date']);
        }

        if (! empty($filters['to_date'])) {
            $query->where('start_date', '<=', $filters['to_date']);
        }

        return $query->orderBy('start_date', 'desc')->orderBy('id', 'desc')->paginate($perPage);
    }

    public function getProgram(int $id): Program
    {
        return Program::with(['sessions.space', 'registrations.customer', 'creator'])->findOrFail($id);
    }

    public function createProgram(array $data, ?string $ipAddress = null): Program
    {
        $startDate = Carbon::parse($data['start_date']);
        $endDate = Carbon::parse($data['end_date']);

        if ($endDate->lt($startDate)) {
            throw new BusinessRuleException('تاريخ نهاية البرنامج يجب أن يكون مساوياً أو بعد تاريخ البداية', 'INVALID_DATES', 422);
        }

        return DB::transaction(function () use ($data, $startDate, $endDate, $ipAddress) {
            $program = Program::create([
                'title' => $data['title'],
                'program_type' => $data['program_type'],
                'description' => $data['description'] ?? null,
                'start_date' => $startDate->toDateString(),
                'end_date' => $endDate->toDateString(),
                'capacity' => $data['capacity'] ?? null,
                'fee' => $data['fee'] ?? '0.00',
                'instructor_name' => $data['instructor_name'] ?? null,
                'status' => $data['status'] ?? ProgramStatus::DRAFT,
                'created_by' => Auth::id() ?? 1,
            ]);

            AuditLogger::log(
                action: 'PROGRAM_CREATED',
                entityType: 'Program',
                entityId: $program->id,
                newValues: [
                    'title' => $program->title,
                    'program_type' => $program->program_type->value,
                    'capacity' => $program->capacity,
                    'fee' => $program->fee,
                ],
                reason: 'إنشاء برنامج جديد',
                ipAddress: $ipAddress
            );

            return $program;
        });
    }

    public function updateProgram(Program $program, array $data, ?string $ipAddress = null): Program
    {
        return DB::transaction(function () use ($program, $data, $ipAddress) {
            $startDate = isset($data['start_date']) ? Carbon::parse($data['start_date']) : $program->start_date;
            $endDate = isset($data['end_date']) ? Carbon::parse($data['end_date']) : $program->end_date;

            if ($endDate->lt($startDate)) {
                throw new BusinessRuleException('تاريخ نهاية البرنامج يجب أن يكون مساوياً أو بعد تاريخ البداية', 'INVALID_DATES', 422);
            }

            $oldValues = $program->only(['title', 'program_type', 'description', 'start_date', 'end_date', 'capacity', 'fee', 'instructor_name', 'status']);

            $program->update([
                'title' => $data['title'] ?? $program->title,
                'program_type' => $data['program_type'] ?? $program->program_type,
                'description' => array_key_exists('description', $data) ? $data['description'] : $program->description,
                'start_date' => $startDate->toDateString(),
                'end_date' => $endDate->toDateString(),
                'capacity' => array_key_exists('capacity', $data) ? $data['capacity'] : $program->capacity,
                'fee' => $data['fee'] ?? $program->fee,
                'instructor_name' => array_key_exists('instructor_name', $data) ? $data['instructor_name'] : $program->instructor_name,
                'status' => $data['status'] ?? $program->status,
            ]);

            AuditLogger::log(
                action: 'PROGRAM_UPDATED',
                entityType: 'Program',
                entityId: $program->id,
                oldValues: $oldValues,
                newValues: $program->only(['title', 'program_type', 'description', 'start_date', 'end_date', 'capacity', 'fee', 'instructor_name', 'status']),
                reason: 'تحديث بيانات البرنامج',
                ipAddress: $ipAddress
            );

            return $program;
        });
    }

    // --- Program Sessions ---

    public function listSessions(int $programId): Collection
    {
        return ProgramSession::with(['space.type', 'generatedBooking', 'attendance'])
            ->where('program_id', $programId)
            ->orderBy('start_at')
            ->get();
    }

    public function getSession(int $id): ProgramSession
    {
        return ProgramSession::with(['program', 'space.type', 'generatedBooking', 'attendance.registration.customer'])
            ->findOrFail($id);
    }

    /**
     * Create session (+ generated booking per D6)
     */
    public function createSession(int $programId, array $data, ?string $ipAddress = null): ProgramSession
    {
        $program = Program::findOrFail($programId);
        $startAt = Carbon::parse($data['start_at']);
        $endAt = Carbon::parse($data['end_at']);

        if ($endAt->lte($startAt)) {
            throw new BusinessRuleException('تاريخ ووقت النهاية يجب أن يكون بعد البداية', 'INVALID_DATES', 422);
        }

        return DB::transaction(function () use ($program, $data, $startAt, $endAt, $ipAddress) {
            $spaceId = $data['space_id'] ?? null;
            $space = null;

            if ($spaceId) {
                $space = Space::with('type')->lockForUpdate()->findOrFail($spaceId);
                if ($space->status !== SpaceStatus::ACTIVE) {
                    throw new BusinessRuleException('المساحة المحددة للجلسة غير نشطة (ACTIVE)', 'SPACE_INACTIVE', 422);
                }

                $seats = $space->type->booking_mode === SpaceBookingMode::EXCLUSIVE ? 1 : $space->capacity;
                $check = $this->bookingService->checkCapacityConflict($space, $startAt, $endAt, $seats);

                if ($check['has_conflict']) {
                    throw new BusinessRuleException(
                        'تعارض في حجز القاعة للجلسة: ' . $check['reason'],
                        'BOOKING_CONFLICT',
                        409,
                        ['conflicts' => $check['conflicts']]
                    );
                }
            }

            $session = ProgramSession::create([
                'program_id' => $program->id,
                'title' => $data['title'] ?? null,
                'start_at' => $startAt,
                'end_at' => $endAt,
                'space_id' => $spaceId,
                'status' => ProgramSessionStatus::ACTIVE,
            ]);

            // D6: Generated booking
            if ($space) {
                $seats = $space->type->booking_mode === SpaceBookingMode::EXCLUSIVE ? 1 : $space->capacity;

                Booking::create([
                    'space_id' => $space->id,
                    'customer_id' => null,
                    'source' => BookingSource::PROGRAM,
                    'subscription_id' => null,
                    'program_session_id' => $session->id,
                    'package_id' => null,
                    'booking_type' => BookingType::HOURLY,
                    'units' => 1,
                    'start_at' => $startAt,
                    'end_at' => $endAt,
                    'seats' => $seats,
                    'status' => BookingStatus::CONFIRMED,
                    'price_snapshot' => '0.00',
                    'notes' => "جلسة برنامج: {$program->title}" . ($session->title ? " - {$session->title}" : ''),
                    'confirmed_by' => Auth::id() ?? 1,
                    'confirmed_at' => now(),
                    'created_by' => Auth::id() ?? 1,
                ]);
            }

            AuditLogger::log(
                action: 'PROGRAM_SESSION_CREATED',
                entityType: 'ProgramSession',
                entityId: $session->id,
                newValues: [
                    'program_id' => $session->program_id,
                    'title' => $session->title,
                    'start_at' => $session->start_at->toDateTimeString(),
                    'end_at' => $session->end_at->toDateTimeString(),
                    'space_id' => $session->space_id,
                ],
                reason: 'إنشاء جلسة برنامج جديدة',
                ipAddress: $ipAddress
            );

            return $session->load(['space.type', 'generatedBooking']);
        });
    }

    /**
     * Update session (D1: CANCELLED session cannot be edited; D6: update generated booking in place)
     */
    public function updateSession(ProgramSession $session, array $data, ?string $ipAddress = null): ProgramSession
    {
        if ($session->status === ProgramSessionStatus::CANCELLED) {
            throw new BusinessRuleException('لا يمكن تعديل جلسة برنامج ملغاة (CANCELLED)', 'SESSION_CANCELLED', 422);
        }

        $startAt = isset($data['start_at']) ? Carbon::parse($data['start_at']) : $session->start_at;
        $endAt = isset($data['end_at']) ? Carbon::parse($data['end_at']) : $session->end_at;

        if ($endAt->lte($startAt)) {
            throw new BusinessRuleException('تاريخ ووقت النهاية يجب أن يكون بعد البداية', 'INVALID_DATES', 422);
        }

        return DB::transaction(function () use ($session, $data, $startAt, $endAt, $ipAddress) {
            $spaceId = array_key_exists('space_id', $data) ? $data['space_id'] : $session->space_id;
            $generatedBooking = $session->generatedBooking;

            if ($spaceId) {
                $space = Space::with('type')->lockForUpdate()->findOrFail($spaceId);
                if ($space->status !== SpaceStatus::ACTIVE) {
                    throw new BusinessRuleException('المساحة المحددة للجلسة غير نشطة (ACTIVE)', 'SPACE_INACTIVE', 422);
                }

                $seats = $space->type->booking_mode === SpaceBookingMode::EXCLUSIVE ? 1 : $space->capacity;
                $excludeBookingId = $generatedBooking ? $generatedBooking->id : null;

                $check = $this->bookingService->checkCapacityConflict($space, $startAt, $endAt, $seats, $excludeBookingId);
                if ($check['has_conflict']) {
                    throw new BusinessRuleException(
                        'تعارض في حجز القاعة للجلسة: ' . $check['reason'],
                        'BOOKING_CONFLICT',
                        409,
                        ['conflicts' => $check['conflicts']]
                    );
                }

                // D6: Update existing generated booking row in place or reuse row
                if ($generatedBooking) {
                    $generatedBooking->update([
                        'space_id' => $space->id,
                        'start_at' => $startAt,
                        'end_at' => $endAt,
                        'seats' => $seats,
                        'status' => BookingStatus::CONFIRMED,
                        'cancel_reason' => null,
                    ]);
                } else {
                    Booking::create([
                        'space_id' => $space->id,
                        'customer_id' => null,
                        'source' => BookingSource::PROGRAM,
                        'subscription_id' => null,
                        'program_session_id' => $session->id,
                        'package_id' => null,
                        'booking_type' => BookingType::HOURLY,
                        'units' => 1,
                        'start_at' => $startAt,
                        'end_at' => $endAt,
                        'seats' => $seats,
                        'status' => BookingStatus::CONFIRMED,
                        'price_snapshot' => '0.00',
                        'notes' => "جلسة برنامج: {$session->program->title}",
                        'confirmed_by' => Auth::id() ?? 1,
                        'confirmed_at' => now(),
                        'created_by' => Auth::id() ?? 1,
                    ]);
                }
            } else {
                // If space removed, set generated booking CANCELLED (D6)
                if ($generatedBooking) {
                    $generatedBooking->update([
                        'status' => BookingStatus::CANCELLED,
                        'cancel_reason' => 'إزالة المساحة من الجلسة',
                    ]);
                }
            }

            $oldValues = $session->only(['title', 'start_at', 'end_at', 'space_id']);

            $session->update([
                'title' => array_key_exists('title', $data) ? $data['title'] : $session->title,
                'start_at' => $startAt,
                'end_at' => $endAt,
                'space_id' => $spaceId,
            ]);

            AuditLogger::log(
                action: 'PROGRAM_SESSION_UPDATED',
                entityType: 'ProgramSession',
                entityId: $session->id,
                oldValues: $oldValues,
                newValues: $session->only(['title', 'start_at', 'end_at', 'space_id']),
                reason: 'تحديث جلسة البرنامج',
                ipAddress: $ipAddress
            );

            return $session->load(['space.type', 'generatedBooking']);
        });
    }

    /**
     * D1: Cancel session (sessions are never deleted)
     */
    public function cancelSession(ProgramSession $session, string $reason, ?string $ipAddress = null): ProgramSession
    {
        if ($session->status === ProgramSessionStatus::CANCELLED) {
            throw new BusinessRuleException('الجلسة ملغاة بالفعل (CANCELLED)', 'INVALID_TRANSITION', 422);
        }

        if (empty(trim($reason))) {
            throw new BusinessRuleException('سبب إلغاء الجلسة إلزامي', 'REASON_REQUIRED', 422);
        }

        // Refuse if any session_attendance row exists (D1)
        if ($session->attendance()->exists()) {
            throw new BusinessRuleException('لا يمكن إلغاء جلسة مسجل عليها سجلات حضور', 'SESSION_HAS_ATTENDANCE', 422);
        }

        return DB::transaction(function () use ($session, $reason, $ipAddress) {
            $session->status = ProgramSessionStatus::CANCELLED;
            $session->cancel_reason = $reason;
            $session->save();

            AuditLogger::log(
                action: 'PROGRAM_SESSION_CANCELLED',
                entityType: 'ProgramSession',
                entityId: $session->id,
                newValues: ['status' => 'CANCELLED', 'cancel_reason' => $reason],
                reason: $reason,
                ipAddress: $ipAddress
            );

            // Cancel generated booking if exists
            $booking = $session->generatedBooking;
            if ($booking && $booking->status !== BookingStatus::CANCELLED) {
                $booking->status = BookingStatus::CANCELLED;
                $booking->cancel_reason = 'إلغاء الجلسة: ' . $reason;
                $booking->save();

                AuditLogger::log(
                    action: 'BOOKING_CANCELLED',
                    entityType: 'Booking',
                    entityId: $booking->id,
                    newValues: ['status' => 'CANCELLED', 'cancel_reason' => $booking->cancel_reason],
                    reason: 'إلغاء الجلسة: ' . $reason,
                    ipAddress: $ipAddress
                );
            }

            return $session->load(['space.type', 'generatedBooking']);
        });
    }

    // --- Program Registrations ---

    public function listRegistrations(int $programId, array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        $perPage = min(max($perPage, 1), 100);
        $query = ProgramRegistration::with(['customer', 'attendance'])
            ->where('program_id', $programId);

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        return $query->orderBy('registered_at', 'desc')->paginate($perPage);
    }

    public function getRegistration(int $id): ProgramRegistration
    {
        return ProgramRegistration::with(['program', 'customer', 'attendance'])->findOrFail($id);
    }

    /**
     * D10: Create Registration (PENDING)
     */
    public function register(int $programId, array $data, ?string $ipAddress = null): ProgramRegistration
    {
        $program = Program::findOrFail($programId);

        if ($program->status !== ProgramStatus::OPEN) {
            throw new BusinessRuleException('التسجيل متاح فقط للبرامج المفتوحة (OPEN)', 'PROGRAM_NOT_OPEN', 422);
        }

        $customer = Customer::findOrFail($data['customer_id']);
        if (! $customer->is_active) {
            throw new BusinessRuleException('لا يمكن تسجيل عميل معطل', 'CUSTOMER_DEACTIVATED', 422);
        }

        $exists = ProgramRegistration::where('program_id', $program->id)
            ->where('customer_id', $customer->id)
            ->exists();

        if ($exists) {
            throw new BusinessRuleException('العميل مسجل بالفعل في هذا البرنامج', 'CUSTOMER_ALREADY_REGISTERED', 422);
        }

        return DB::transaction(function () use ($program, $customer, $ipAddress) {
            $registration = ProgramRegistration::create([
                'program_id' => $program->id,
                'customer_id' => $customer->id,
                'status' => RegistrationStatus::PENDING,
                'fee_amount' => $program->fee,
                'registered_at' => now(),
                'created_by' => Auth::id() ?? 1,
            ]);

            AuditLogger::log(
                action: 'PROGRAM_REGISTRATION_CREATED',
                entityType: 'ProgramRegistration',
                entityId: $registration->id,
                newValues: [
                    'program_id' => $registration->program_id,
                    'customer_id' => $registration->customer_id,
                    'fee_amount' => $registration->fee_amount,
                    'status' => 'PENDING',
                ],
                reason: 'تسجيل عميل في برنامج بحالة PENDING',
                ipAddress: $ipAddress
            );

            return $registration->load(['program', 'customer']);
        });
    }

    /**
     * D10: Confirm registration -> if full -> WAITLISTED; else -> CONFIRMED + D9 invoice
     */
    public function confirmRegistration(ProgramRegistration $registration, ?string $ipAddress = null): ProgramRegistration
    {
        if ($registration->status !== RegistrationStatus::PENDING) {
            throw new BusinessRuleException('لا يمكن تأكيد تسجيل غير معلق (PENDING)', 'INVALID_TRANSITION', 422);
        }

        return DB::transaction(function () use ($registration, $ipAddress) {
            $program = $registration->program;

            if ($program->capacity !== null) {
                $confirmedCount = ProgramRegistration::where('program_id', $program->id)
                    ->where('status', RegistrationStatus::CONFIRMED)
                    ->count();

                if ($confirmedCount >= $program->capacity) {
                    $registration->status = RegistrationStatus::WAITLISTED;
                    $registration->save();

                    AuditLogger::log(
                        action: 'PROGRAM_REGISTRATION_WAITLISTED',
                        entityType: 'ProgramRegistration',
                        entityId: $registration->id,
                        newValues: ['status' => 'WAITLISTED'],
                        reason: 'تحويل التسجيل إلى قائمة الانتظار لاكتمال السعة',
                        ipAddress: $ipAddress
                    );

                    return $registration->load(['program', 'customer']);
                }
            }

            $registration->status = RegistrationStatus::CONFIRMED;
            $registration->save();

            AuditLogger::log(
                action: 'PROGRAM_REGISTRATION_CONFIRMED',
                entityType: 'ProgramRegistration',
                entityId: $registration->id,
                newValues: ['status' => 'CONFIRMED'],
                reason: 'تأكيد تسجيل العميل في البرنامج',
                ipAddress: $ipAddress
            );

            // D9: Automatic invoice if fee > 0
            if (bccomp((string) $registration->fee_amount, '0.00', 2) > 0) {
                $this->invoiceService->createAutomaticInvoiceForRegistration($registration);
            }

            return $registration->load(['program', 'customer']);
        });
    }

    /**
     * D10: Manual promotion from WAITLISTED to CONFIRMED
     */
    public function promoteWaitlisted(ProgramRegistration $registration, ?string $ipAddress = null): ProgramRegistration
    {
        if ($registration->status !== RegistrationStatus::WAITLISTED) {
            throw new BusinessRuleException('الترقية متاحة فقط للتسجيلات في قائمة الانتظار (WAITLISTED)', 'INVALID_TRANSITION', 422);
        }

        return DB::transaction(function () use ($registration, $ipAddress) {
            $program = $registration->program;

            if ($program->capacity !== null) {
                $confirmedCount = ProgramRegistration::where('program_id', $program->id)
                    ->where('status', RegistrationStatus::CONFIRMED)
                    ->count();

                if ($confirmedCount >= $program->capacity) {
                    throw new BusinessRuleException('سعة البرنامج ممتلئة حالياً، لا يمكن الترقية', 'CAPACITY_FULL', 422);
                }
            }

            $registration->status = RegistrationStatus::CONFIRMED;
            $registration->save();

            AuditLogger::log(
                action: 'PROGRAM_REGISTRATION_PROMOTED',
                entityType: 'ProgramRegistration',
                entityId: $registration->id,
                newValues: ['status' => 'CONFIRMED'],
                reason: 'ترقية التسجيل يدوياً من قائمة الانتظار إلى مؤكد',
                ipAddress: $ipAddress
            );

            // D9: Automatic invoice if fee > 0
            if (bccomp((string) $registration->fee_amount, '0.00', 2) > 0) {
                $this->invoiceService->createAutomaticInvoiceForRegistration($registration);
            }

            return $registration->load(['program', 'customer']);
        });
    }

    /**
     * Cancel registration (BR-031: warns if open invoice exists)
     */
    public function cancelRegistration(ProgramRegistration $registration, string $reason, ?string $ipAddress = null): array
    {
        if ($registration->status === RegistrationStatus::CANCELLED) {
            throw new BusinessRuleException('التسجيل ملغي بالفعل', 'INVALID_TRANSITION', 422);
        }

        if (empty(trim($reason))) {
            throw new BusinessRuleException('سبب إلغاء التسجيل إلزامي', 'REASON_REQUIRED', 422);
        }

        $warnings = [];

        // BR-031: Warn if there is an open invoice
        $openInvoices = DB::table('invoices')
            ->join('invoice_items', 'invoices.id', '=', 'invoice_items.invoice_id')
            ->where('invoice_items.registration_id', $registration->id)
            ->whereIn('invoices.status', ['ISSUED', 'PARTIALLY_PAID'])
            ->select('invoices.invoice_number')
            ->get();

        foreach ($openInvoices as $inv) {
            $warnings[] = "تنبيه: توجد فاتورة مفتوحة مرتبطة بهذا التسجيل ({$inv->invoice_number}) ولن تُعدَّل أو تُلغى تلقائياً";
        }

        $registration = DB::transaction(function () use ($registration, $reason, $ipAddress) {
            $registration->status = RegistrationStatus::CANCELLED;
            $registration->save();

            AuditLogger::log(
                action: 'PROGRAM_REGISTRATION_CANCELLED',
                entityType: 'ProgramRegistration',
                entityId: $registration->id,
                newValues: ['status' => 'CANCELLED'],
                reason: $reason,
                ipAddress: $ipAddress
            );

            return $registration;
        });

        return [
            'registration' => $registration->load(['program', 'customer']),
            'warnings' => $warnings,
        ];
    }

    // --- Session Attendance ---

    public function getAttendance(ProgramSession $session): Collection
    {
        return SessionAttendance::with('registration.customer')
            ->where('session_id', $session->id)
            ->get();
    }

    /**
     * D11: Bulk upsert attendance [{registration_id, attended}]
     */
    public function recordAttendance(ProgramSession $session, array $records, ?string $ipAddress = null): Collection
    {
        // D1: Session must be ACTIVE
        if ($session->status !== ProgramSessionStatus::ACTIVE) {
            throw new BusinessRuleException('لا يمكن تسجيل الحضور على جلسة ملغاة (CANCELLED)', 'SESSION_CANCELLED', 422);
        }

        // Load valid CONFIRMED registrations for this program
        $validRegistrationIds = ProgramRegistration::where('program_id', $session->program_id)
            ->where('status', RegistrationStatus::CONFIRMED)
            ->pluck('id')
            ->all();

        return DB::transaction(function () use ($session, $records, $validRegistrationIds, $ipAddress) {
            $userId = Auth::id() ?? 1;
            $now = now();

            foreach ($records as $record) {
                $regId = (int) $record['registration_id'];
                if (! in_array($regId, $validRegistrationIds, true)) {
                    throw new BusinessRuleException("التسجيل رقم {$regId} غير مؤكد أو لا يتبع هذا البرنامج", 'INVALID_REGISTRATION', 422);
                }

                $attended = (bool) $record['attended'];

                SessionAttendance::updateOrCreate(
                    [
                        'session_id' => $session->id,
                        'registration_id' => $regId,
                    ],
                    [
                        'attended' => $attended,
                        'marked_by' => $userId,
                        'marked_at' => $now,
                    ]
                );
            }

            AuditLogger::log(
                action: 'SESSION_ATTENDANCE_RECORDED',
                entityType: 'ProgramSession',
                entityId: $session->id,
                newValues: ['records_count' => count($records)],
                reason: 'تسجيل وتحديث حضور الجلسة',
                ipAddress: $ipAddress
            );

            return SessionAttendance::with('registration.customer')
                ->where('session_id', $session->id)
                ->get();
        });
    }
}


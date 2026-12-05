<?php

namespace App\Services;

use App\Enums\BookingStatus;
use App\Enums\ExpenseStatus;
use App\Enums\InvoiceStatus;
use App\Enums\PaymentType;
use App\Enums\ProgramSessionStatus;
use App\Enums\ProgramStatus;
use App\Enums\RegistrationStatus;
use App\Enums\SpaceBookingMode;
use App\Enums\SpaceStatus;
use App\Enums\SubscriptionStatus;
use App\Models\Booking;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\Program;
use App\Models\ProgramRegistration;
use App\Models\ProgramSession;
use App\Models\SessionAttendance;
use App\Models\Space;
use App\Models\Subscription;
use App\Models\SystemSetting;
use Carbon\Carbon;
use Carbon\CarbonPeriod;
use Illuminate\Support\Facades\DB;

class ReportService
{
    /**
     * CSV output helper with UTF-8 BOM (\xEF\xBB\xBF)
     */
    public static function toCsv(array $headers, array $rows): string
    {
        $output = fopen('php://memory', 'r+');
        // UTF-8 BOM
        fputs($output, "\xEF\xBB\xBF");

        fputcsv($output, $headers);
        foreach ($rows as $row) {
            fputcsv($output, $row);
        }

        rewind($output);
        $csv = stream_get_contents($output);
        fclose($output);

        return $csv;
    }

    /**
     * FR-042: Bookings Report
     */
    public function bookings(array $filters): array
    {
        $query = Booking::with(['space', 'customer']);

        if (! empty($filters['from_date'])) {
            $query->where('start_at', '>=', Carbon::parse($filters['from_date'])->startOfDay());
        }
        if (! empty($filters['to_date'])) {
            $query->where('end_at', '<=', Carbon::parse($filters['to_date'])->endOfDay());
        }
        if (! empty($filters['space_id'])) {
            $query->where('space_id', $filters['space_id']);
        }
        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        if (! empty($filters['source'])) {
            $query->where('source', $filters['source']);
        }

        $bookings = $query->orderBy('start_at', 'desc')->get();

        $totalRevenue = '0.00';
        $confirmedCount = 0;

        foreach ($bookings as $b) {
            if ($b->status === BookingStatus::CONFIRMED) {
                $confirmedCount++;
                $totalRevenue = bcadd($totalRevenue, (string) $b->price_snapshot, 2);
            }
        }

        return [
            'summary' => [
                'total_bookings' => $bookings->count(),
                'confirmed_bookings' => $confirmedCount,
                'total_revenue' => $totalRevenue,
            ],
            'items' => $bookings,
        ];
    }

    /**
     * FR-043: Occupancy Report
     */
    public function occupancy(array $filters): array
    {
        $fromDate = isset($filters['from_date']) ? Carbon::parse($filters['from_date'])->startOfDay() : now()->startOfMonth();
        $toDate = isset($filters['to_date']) ? Carbon::parse($filters['to_date'])->endOfDay() : now()->endOfMonth();

        $workingDaysSetting = SystemSetting::where('setting_key', 'working_days')->value('setting_value') ?: '1,2,3,4,5';
        $workingDays = array_map('intval', explode(',', $workingDaysSetting));

        $openingTime = SystemSetting::where('setting_key', 'daily_opening_time')->value('setting_value') ?: '08:00';
        $closingTime = SystemSetting::where('setting_key', 'daily_closing_time')->value('setting_value') ?: '22:00';

        $openHour = (int) explode(':', $openingTime)[0];
        $closeHour = (int) explode(':', $closingTime)[0];
        $dailyOperatingHours = max(1, $closeHour - $openHour);

        // Count working days in period
        $period = CarbonPeriod::create($fromDate->copy()->startOfDay(), $toDate->copy()->startOfDay());
        $workingDaysCount = 0;
        foreach ($period as $dt) {
            if (in_array((int) $dt->isoFormat('E'), $workingDays, true)) {
                $workingDaysCount++;
            }
        }

        $spaces = Space::with('type')->where('status', SpaceStatus::ACTIVE)->get();
        $spaceReports = [];
        $totalAvailableHours = 0;
        $totalBookedHours = 0;

        foreach ($spaces as $space) {
            $availableHours = $workingDaysCount * $dailyOperatingHours;

            // Get confirmed bookings for this space in the range
            $bookings = Booking::where('space_id', $space->id)
                ->where('status', BookingStatus::CONFIRMED)
                ->where('start_at', '<', $toDate)
                ->where('end_at', '>', $fromDate)
                ->get();

            $bookedHours = 0.0;
            foreach ($bookings as $b) {
                $bStart = $b->start_at->lt($fromDate) ? $fromDate->copy() : $b->start_at->copy();
                $bEnd = $b->end_at->gt($toDate) ? $toDate->copy() : $b->end_at->copy();
                $diffHours = max(0, $bStart->floatDiffInHours($bEnd));

                if ($space->type->booking_mode === SpaceBookingMode::EXCLUSIVE) {
                    $bookedHours += $diffHours;
                } else {
                    $bookedHours += $diffHours * $b->seats;
                }
            }

            if ($space->type->booking_mode === SpaceBookingMode::EXCLUSIVE) {
                $occupancyRate = $availableHours > 0 ? round(($bookedHours / $availableHours) * 100, 2) : 0.0;
                $spaceCapacity = 1;
            } else {
                $spaceCapacity = $space->capacity;
                $seatAvailableHours = $availableHours * $spaceCapacity;
                $occupancyRate = $seatAvailableHours > 0 ? round(($bookedHours / $seatAvailableHours) * 100, 2) : 0.0;
            }

            $spaceReports[] = [
                'space_id' => $space->id,
                'code' => $space->code,
                'name' => $space->name,
                'type' => $space->type->name,
                'booking_mode' => $space->type->booking_mode->value,
                'capacity' => $spaceCapacity,
                'available_hours' => $availableHours,
                'booked_hours' => round($bookedHours, 2),
                'occupancy_rate' => $occupancyRate,
            ];

            $totalAvailableHours += $availableHours * $spaceCapacity;
            $totalBookedHours += $bookedHours;
        }

        $overallOccupancyRate = $totalAvailableHours > 0 ? round(($totalBookedHours / $totalAvailableHours) * 100, 2) : 0.0;

        return [
            'summary' => [
                'from_date' => $fromDate->toDateString(),
                'to_date' => $toDate->toDateString(),
                'working_days_count' => $workingDaysCount,
                'daily_operating_hours' => $dailyOperatingHours,
                'total_available_hours' => $totalAvailableHours,
                'total_booked_hours' => round($totalBookedHours, 2),
                'overall_occupancy_rate' => $overallOccupancyRate,
            ],
            'spaces' => $spaceReports,
        ];
    }

    /**
     * FR-044 & D19: Revenue Report
     */
    public function revenue(array $filters): array
    {
        $fromDate = isset($filters['from_date']) ? Carbon::parse($filters['from_date'])->startOfDay() : now()->startOfMonth();
        $toDate = isset($filters['to_date']) ? Carbon::parse($filters['to_date'])->endOfDay() : now()->endOfMonth();

        $payments = Payment::with([
            'invoice.items.subscription.package.service',
            'invoice.items.booking.package.service',
            'invoice.items.booking.space.service',
        ])
            ->whereBetween('paid_at', [$fromDate, $toDate])
            ->get();

        $totalPayments = '0.00';
        $totalRefunds = '0.00';
        $byMethod = ['CASH' => '0.00', 'BANK_TRANSFER' => '0.00', 'OTHER' => '0.00'];
        $byService = [];

        foreach ($payments as $p) {
            $amt = (string) $p->amount;
            $method = $p->payment_method->value;
            if (! isset($byMethod[$method])) {
                $byMethod[$method] = '0.00';
            }

            if ($p->payment_type === PaymentType::PAYMENT) {
                $totalPayments = bcadd($totalPayments, $amt, 2);
                $byMethod[$method] = bcadd($byMethod[$method], $amt, 2);
                $multiplier = '1.0';
            } else {
                $totalRefunds = bcadd($totalRefunds, $amt, 2);
                $byMethod[$method] = bcsub($byMethod[$method], $amt, 2);
                $multiplier = '-1.0';
            }

            // D19: Distribute across invoice items
            $invoice = $p->invoice;
            if ($invoice && bccomp((string) $invoice->subtotal, '0.00', 2) > 0 && $invoice->items->isNotEmpty()) {
                foreach ($invoice->items as $item) {
                    $itemRatio = bcdiv((string) $item->line_total, (string) $invoice->subtotal, 4);
                    $allocatedAmt = bcmul(bcmul($amt, $itemRatio, 4), $multiplier, 2);

                    // Determine service name
                    $serviceName = 'غير مصنف';
                    if ($item->subscription && $item->subscription->package && $item->subscription->package->service) {
                        $serviceName = $item->subscription->package->service->name;
                    } elseif ($item->booking) {
                        if ($item->booking->package && $item->booking->package->service) {
                            $serviceName = $item->booking->package->service->name;
                        } elseif ($item->booking->space && $item->booking->space->service) {
                            $serviceName = $item->booking->space->service->name;
                        }
                    }

                    if (! isset($byService[$serviceName])) {
                        $byService[$serviceName] = '0.00';
                    }
                    $byService[$serviceName] = bcadd($byService[$serviceName], $allocatedAmt, 2);
                }
            } else {
                $serviceName = 'غير مصنف';
                $signedAmt = bcmul($amt, $multiplier, 2);
                if (! isset($byService[$serviceName])) {
                    $byService[$serviceName] = '0.00';
                }
                $byService[$serviceName] = bcadd($byService[$serviceName], $signedAmt, 2);
            }
        }

        $netRevenue = bcsub($totalPayments, $totalRefunds, 2);

        return [
            'summary' => [
                'from_date' => $fromDate->toDateString(),
                'to_date' => $toDate->toDateString(),
                'total_payments' => $totalPayments,
                'total_refunds' => $totalRefunds,
                'net_revenue' => $netRevenue,
            ],
            'by_payment_method' => $byMethod,
            'by_service' => $byService,
            'payments' => $payments,
        ];
    }

    /**
     * FR-045: Subscriptions Report
     */
    public function subscriptions(array $filters): array
    {
        $fromDate = isset($filters['from_date']) ? Carbon::parse($filters['from_date'])->startOfDay() : now()->startOfMonth();
        $toDate = isset($filters['to_date']) ? Carbon::parse($filters['to_date'])->endOfDay() : now()->endOfMonth();

        $today = now()->toDateString();
        $activeCount = Subscription::where('status', SubscriptionStatus::ACTIVE)
            ->where('start_date', '<=', $today)
            ->where('end_date', '>=', $today)
            ->count();

        $newCount = Subscription::whereBetween('start_date', [$fromDate->toDateString(), $toDate->toDateString()])
            ->whereNull('renewed_from_id')
            ->count();

        $renewedCount = Subscription::whereBetween('start_date', [$fromDate->toDateString(), $toDate->toDateString()])
            ->whereNotNull('renewed_from_id')
            ->count();

        $expiredCount = Subscription::where('status', SubscriptionStatus::EXPIRED)
            ->whereBetween('end_date', [$fromDate->toDateString(), $toDate->toDateString()])
            ->count();

        $subscriptions = Subscription::with(['customer', 'package', 'space'])
            ->whereBetween('start_date', [$fromDate->toDateString(), $toDate->toDateString()])
            ->orderBy('start_date', 'desc')
            ->get();

        return [
            'summary' => [
                'from_date' => $fromDate->toDateString(),
                'to_date' => $toDate->toDateString(),
                'active_subscriptions' => $activeCount,
                'new_subscriptions' => $newCount,
                'renewed_subscriptions' => $renewedCount,
                'expired_subscriptions' => $expiredCount,
            ],
            'subscriptions' => $subscriptions,
        ];
    }

    /**
     * FR-067: Expenses Report & Monthly Summary
     */
    public function expenses(array $filters): array
    {
        $fromDate = isset($filters['from_date']) ? Carbon::parse($filters['from_date'])->startOfDay() : now()->startOfMonth();
        $toDate = isset($filters['to_date']) ? Carbon::parse($filters['to_date'])->endOfDay() : now()->endOfMonth();

        $expenses = Expense::with('category')
            ->where('status', ExpenseStatus::ACTIVE)
            ->whereBetween('expense_date', [$fromDate->toDateString(), $toDate->toDateString()])
            ->get();

        $totalExpenses = '0.00';
        $byCategory = [];

        foreach ($expenses as $exp) {
            $catName = $exp->category ? $exp->category->name : 'غير مصنف';
            $amt = (string) $exp->amount;
            $totalExpenses = bcadd($totalExpenses, $amt, 2);

            if (! isset($byCategory[$catName])) {
                $byCategory[$catName] = '0.00';
            }
            $byCategory[$catName] = bcadd($byCategory[$catName], $amt, 2);
        }

        // Monthly Summary (FR-067): Revenue, Expenses, Net
        $payments = Payment::whereBetween('paid_at', [$fromDate, $toDate])->get();
        $revenueTotal = '0.00';
        foreach ($payments as $p) {
            if ($p->payment_type === PaymentType::PAYMENT) {
                $revenueTotal = bcadd($revenueTotal, (string) $p->amount, 2);
            } else {
                $revenueTotal = bcsub($revenueTotal, (string) $p->amount, 2);
            }
        }

        $netTotal = bcsub($revenueTotal, $totalExpenses, 2);

        return [
            'summary' => [
                'from_date' => $fromDate->toDateString(),
                'to_date' => $toDate->toDateString(),
                'total_revenue' => $revenueTotal,
                'total_expenses' => $totalExpenses,
                'net_income' => $netTotal,
            ],
            'by_category' => $byCategory,
            'expenses' => $expenses,
        ];
    }

    /**
     * FR-068: Receivables & Aging Report
     */
    public function receivables(array $filters): array
    {
        $today = now()->startOfDay();

        $invoices = Invoice::with('customer')
            ->where('status', '!=', InvoiceStatus::VOID)
            ->whereIn('status', [InvoiceStatus::ISSUED, InvoiceStatus::PARTIALLY_PAID])
            ->get();

        $totalDue = '0.00';
        $totalOverdue = '0.00';
        $agingBuckets = [
            'current' => '0.00',
            '0_30' => '0.00',
            '31_60' => '0.00',
            '60_plus' => '0.00',
        ];

        $items = [];

        foreach ($invoices as $inv) {
            $remaining = bcsub((string) $inv->total_amount, (string) $inv->paid_amount, 2);
            if (bccomp($remaining, '0.00', 2) <= 0) {
                continue;
            }

            $totalDue = bcadd($totalDue, $remaining, 2);
            $dueDate = $inv->due_date->startOfDay();

            if ($dueDate->lt($today)) {
                $daysOverdue = (int) $dueDate->diffInDays($today);
                $totalOverdue = bcadd($totalOverdue, $remaining, 2);

                if ($daysOverdue <= 30) {
                    $bucket = '0_30';
                } elseif ($daysOverdue <= 60) {
                    $bucket = '31_60';
                } else {
                    $bucket = '60_plus';
                }
            } else {
                $daysOverdue = 0;
                $bucket = 'current';
            }

            $agingBuckets[$bucket] = bcadd($agingBuckets[$bucket], $remaining, 2);

            $items[] = [
                'invoice_id' => $inv->id,
                'invoice_number' => $inv->invoice_number,
                'customer_code' => $inv->customer->customer_code,
                'customer_name' => $inv->customer->customer_type->value === 'COMPANY' ? $inv->customer->company_name : $inv->customer->full_name,
                'issue_date' => $inv->issue_date->format('Y-m-d'),
                'due_date' => $inv->due_date->format('Y-m-d'),
                'total_amount' => (string) $inv->total_amount,
                'paid_amount' => (string) $inv->paid_amount,
                'remaining' => $remaining,
                'days_overdue' => $daysOverdue,
                'aging_bucket' => $bucket,
            ];
        }

        return [
            'summary' => [
                'total_due' => $totalDue,
                'total_overdue' => $totalOverdue,
                'aging_buckets' => $agingBuckets,
            ],
            'invoices' => $items,
        ];
    }

    /**
     * FR-069: Program Participants & Attendance Report
     */
    public function programParticipants(array $filters): array
    {
        $query = Program::with(['sessions', 'registrations.customer']);

        if (! empty($filters['program_id'])) {
            $query->where('id', $filters['program_id']);
        }

        $programs = $query->get();
        $reports = [];

        foreach ($programs as $prog) {
            $confirmedRegistrations = $prog->registrations->where('status', RegistrationStatus::CONFIRMED);
            $activeSessions = $prog->sessions->where('status', ProgramSessionStatus::ACTIVE);

            $totalPossibleAttendances = $confirmedRegistrations->count() * $activeSessions->count();
            $actualAttendances = 0;

            if ($totalPossibleAttendances > 0) {
                $sessionIds = $activeSessions->pluck('id')->all();
                $actualAttendances = SessionAttendance::whereIn('session_id', $sessionIds)
                    ->where('attended', true)
                    ->count();

                $attendanceRate = round(($actualAttendances / $totalPossibleAttendances) * 100, 2);
            } else {
                $attendanceRate = 0.0;
            }

            $participants = [];
            foreach ($prog->registrations as $reg) {
                $regAttendedCount = SessionAttendance::where('registration_id', $reg->id)
                    ->where('attended', true)
                    ->count();

                $participants[] = [
                    'registration_id' => $reg->id,
                    'customer_code' => $reg->customer->customer_code,
                    'customer_name' => $reg->customer->customer_type->value === 'COMPANY' ? $reg->customer->company_name : $reg->customer->full_name,
                    'status' => $reg->status->value,
                    'fee_amount' => (string) $reg->fee_amount,
                    'attended_sessions' => $regAttendedCount,
                ];
            }

            $reports[] = [
                'program_id' => $prog->id,
                'title' => $prog->title,
                'program_type' => $prog->program_type->value,
                'capacity' => $prog->capacity,
                'total_registrations' => $prog->registrations->count(),
                'confirmed_registrations' => $confirmedRegistrations->count(),
                'active_sessions_count' => $activeSessions->count(),
                'attendance_rate' => $attendanceRate,
                'participants' => $participants,
            ];
        }

        return [
            'programs' => $reports,
        ];
    }
}


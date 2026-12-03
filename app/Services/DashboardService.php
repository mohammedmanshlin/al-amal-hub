<?php

namespace App\Services;

use App\Enums\BookingStatus;
use App\Enums\ExpenseStatus;
use App\Enums\InvoiceStatus;
use App\Enums\PaymentType;
use App\Enums\ProgramStatus;
use App\Enums\RegistrationStatus;
use App\Enums\SubscriptionStatus;
use App\Models\Booking;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\Program;
use App\Models\Subscription;
use App\Models\SystemSetting;
use App\Models\User;
use Carbon\Carbon;

class DashboardService
{
    public function __construct(
        protected ReportService $reportService
    ) {}

    public function kpis(User $user): array
    {
        $hasFinancial = $user->hasPermission('dashboard.financial');
        $hasOperational = $user->hasPermission('dashboard.operational');

        $kpis = [];

        if ($hasFinancial) {
            $monthStart = now()->startOfMonth();
            $monthEnd = now()->endOfMonth();

            // Revenue this month
            $payments = Payment::whereBetween('paid_at', [$monthStart, $monthEnd])->get();
            $rev = '0.00';
            foreach ($payments as $p) {
                if ($p->payment_type === PaymentType::PAYMENT) {
                    $rev = bcadd($rev, (string) $p->amount, 2);
                } else {
                    $rev = bcsub($rev, (string) $p->amount, 2);
                }
            }

            // Expenses this month
            $exp = (string) Expense::where('status', ExpenseStatus::ACTIVE)
                ->whereBetween('expense_date', [$monthStart->toDateString(), $monthEnd->toDateString()])
                ->sum('amount');
            $expFormatted = number_format((float) $exp, 2, '.', '');

            // Net this month
            $net = bcsub($rev, $expFormatted, 2);

            // Receivables & Overdue
            $today = now()->startOfDay();
            $unpaidInvoices = Invoice::where('status', '!=', InvoiceStatus::VOID)
                ->whereIn('status', [InvoiceStatus::ISSUED, InvoiceStatus::PARTIALLY_PAID])
                ->get();

            $totalReceivables = '0.00';
            $overdueAmount = '0.00';

            foreach ($unpaidInvoices as $inv) {
                $rem = bcsub((string) $inv->total_amount, (string) $inv->paid_amount, 2);
                $totalReceivables = bcadd($totalReceivables, $rem, 2);

                if ($inv->due_date->startOfDay()->lt($today)) {
                    $overdueAmount = bcadd($overdueAmount, $rem, 2);
                }
            }

            // Collection rate this month
            $invoicesThisMonth = Invoice::where('status', '!=', InvoiceStatus::VOID)
                ->whereBetween('issue_date', [$monthStart->toDateString(), $monthEnd->toDateString()])
                ->get();

            $billedThisMonth = '0.00';
            $paidThisMonth = '0.00';
            foreach ($invoicesThisMonth as $inv) {
                $billedThisMonth = bcadd($billedThisMonth, (string) $inv->total_amount, 2);
                $paidThisMonth = bcadd($paidThisMonth, (string) $inv->paid_amount, 2);
            }

            $collectionRate = bccomp($billedThisMonth, '0.00', 2) > 0
                ? round(((float) $paidThisMonth / (float) $billedThisMonth) * 100, 2)
                : 0.0;

            $kpis['financial'] = [
                'revenue_this_month' => $rev,
                'expenses_this_month' => $expFormatted,
                'net_this_month' => $net,
                'total_receivables' => $totalReceivables,
                'overdue_amount' => $overdueAmount,
                'collection_rate' => $collectionRate,
            ];
        }

        if ($hasOperational) {
            $today = now()->toDateString();

            // Active subscriptions
            $activeSubs = Subscription::where('status', SubscriptionStatus::ACTIVE)
                ->where('start_date', '<=', $today)
                ->where('end_date', '>=', $today)
                ->count();

            // Today's bookings
            $todayBookings = Booking::where('status', BookingStatus::CONFIRMED)
                ->where('start_at', '<=', now()->endOfDay())
                ->where('end_at', '>=', now()->startOfDay())
                ->count();

            // Overall occupancy this month
            $occupancyReport = $this->reportService->occupancy([
                'from_date' => now()->startOfMonth()->toDateString(),
                'to_date' => now()->endOfMonth()->toDateString(),
            ]);

            // Open programs count
            $openPrograms = Program::where('status', ProgramStatus::OPEN)->count();

            $kpis['operational'] = [
                'active_subscriptions' => $activeSubs,
                'today_bookings_count' => $todayBookings,
                'overall_occupancy_rate' => $occupancyReport['summary']['overall_occupancy_rate'],
                'open_programs_count' => $openPrograms,
            ];
        }

        return $kpis;
    }

    public function alerts(User $user): array
    {
        $alerts = [];
        $today = now()->startOfDay();

        // 1. Subscriptions expiring soon
        $expiryDays = (int) (SystemSetting::where('setting_key', 'expiry_alert_days')->value('setting_value') ?: 7);
        $thresholdDate = $today->copy()->addDays($expiryDays)->toDateString();

        $expiringSubs = Subscription::with(['customer', 'package'])
            ->where('status', SubscriptionStatus::ACTIVE)
            ->whereBetween('end_date', [$today->toDateString(), $thresholdDate])
            ->get();

        $alerts['expiring_subscriptions'] = [
            'count' => $expiringSubs->count(),
            'threshold_days' => $expiryDays,
            'items' => $expiringSubs,
        ];

        // 2. Overdue invoices
        $overdueInvoices = Invoice::with('customer')
            ->where('status', '!=', InvoiceStatus::VOID)
            ->whereIn('status', [InvoiceStatus::ISSUED, InvoiceStatus::PARTIALLY_PAID])
            ->where('due_date', '<', $today->toDateString())
            ->get();

        $alerts['overdue_invoices'] = [
            'count' => $overdueInvoices->count(),
            'items' => $overdueInvoices,
        ];

        // 3. Pending bookings
        $pendingBookings = Booking::with(['space', 'customer'])
            ->where('status', BookingStatus::PENDING)
            ->get();

        $alerts['pending_bookings'] = [
            'count' => $pendingBookings->count(),
            'items' => $pendingBookings,
        ];

        // 4. Programs near capacity
        $alertPercent = (float) (SystemSetting::where('setting_key', 'program_full_alert_percent')->value('setting_value') ?: 90);
        $programs = Program::with('registrations')
            ->where('status', ProgramStatus::OPEN)
            ->whereNotNull('capacity')
            ->where('capacity', '>', 0)
            ->get();

        $nearCapacityPrograms = [];
        foreach ($programs as $prog) {
            $confirmed = $prog->registrations->where('status', RegistrationStatus::CONFIRMED)->count();
            $fillRate = ($confirmed / $prog->capacity) * 100;
            if ($fillRate >= $alertPercent) {
                $nearCapacityPrograms[] = [
                    'program_id' => $prog->id,
                    'title' => $prog->title,
                    'capacity' => $prog->capacity,
                    'confirmed_registrations' => $confirmed,
                    'fill_rate' => round($fillRate, 2),
                ];
            }
        }

        $alerts['programs_near_capacity'] = [
            'count' => count($nearCapacityPrograms),
            'threshold_percent' => $alertPercent,
            'items' => $nearCapacityPrograms,
        ];

        return $alerts;
    }
}


<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ReportService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class ReportController extends Controller
{
    public function __construct(
        protected ReportService $reportService
    ) {}

    protected function formatResponse(array $data, array $csvHeaders, array $csvRows, string $filename, Request $request): JsonResponse|Response
    {
        if ($request->input('format') === 'csv') {
            $csv = ReportService::toCsv($csvHeaders, $csvRows);

            return response($csv, 200, [
                'Content-Type' => 'text/csv; charset=UTF-8',
                'Content-Disposition' => "attachment; filename=\"{$filename}.csv\"",
            ]);
        }

        return response()->json([
            'data' => $data,
        ]);
    }

    public function bookings(Request $request): JsonResponse|Response
    {
        $filters = $request->only(['from_date', 'to_date', 'space_id', 'status', 'source']);
        $result = $this->reportService->bookings($filters);

        $headers = ['#', 'المساحة', 'العميل', 'المصدر', 'الحالة', 'البداية', 'النهاية', 'المقاعد', 'السعر'];
        $rows = [];
        foreach ($result['items'] as $b) {
            $rows[] = [
                $b->id,
                $b->space ? $b->space->name : '',
                $b->customer ? ($b->customer->full_name ?: $b->customer->company_name) : 'بدون عميل',
                $b->source->value,
                $b->status->value,
                $b->start_at->format('Y-m-d H:i'),
                $b->end_at->format('Y-m-d H:i'),
                $b->seats,
                $b->price_snapshot,
            ];
        }

        return $this->formatResponse($result, $headers, $rows, 'bookings_report', $request);
    }

    public function occupancy(Request $request): JsonResponse|Response
    {
        $filters = $request->only(['from_date', 'to_date']);
        $result = $this->reportService->occupancy($filters);

        $headers = ['رمز المساحة', 'اسم المساحة', 'النوع', 'نمط الحجز', 'السعة', 'الساعات المتاحة', 'الساعات المحجوزة', 'نسبة الإشغال %'];
        $rows = [];
        foreach ($result['spaces'] as $s) {
            $rows[] = [
                $s['code'],
                $s['name'],
                $s['type'],
                $s['booking_mode'],
                $s['capacity'],
                $s['available_hours'],
                $s['booked_hours'],
                $s['occupancy_rate'] . '%',
            ];
        }

        return $this->formatResponse($result, $headers, $rows, 'occupancy_report', $request);
    }

    public function revenue(Request $request): JsonResponse|Response
    {
        $filters = $request->only(['from_date', 'to_date']);
        $result = $this->reportService->revenue($filters);

        $headers = ['رقم الإيصال', 'رقم الفاتورة', 'العميل', 'النوع', 'المبلغ', 'طريقة الدفع', 'تاريخ الدفع'];
        $rows = [];
        foreach ($result['payments'] as $p) {
            $rows[] = [
                $p->receipt_number,
                $p->invoice ? $p->invoice->invoice_number : '',
                $p->invoice && $p->invoice->customer ? ($p->invoice->customer->full_name ?: $p->invoice->customer->company_name) : '',
                $p->payment_type->value,
                $p->amount,
                $p->payment_method->value,
                $p->paid_at->format('Y-m-d H:i'),
            ];
        }

        return $this->formatResponse($result, $headers, $rows, 'revenue_report', $request);
    }

    public function subscriptions(Request $request): JsonResponse|Response
    {
        $filters = $request->only(['from_date', 'to_date']);
        $result = $this->reportService->subscriptions($filters);

        $headers = ['#', 'العميل', 'الباقة', 'المساحة', 'البداية', 'النهاية', 'الحالة', 'السعر'];
        $rows = [];
        foreach ($result['subscriptions'] as $s) {
            $rows[] = [
                $s->id,
                $s->customer ? ($s->customer->full_name ?: $s->customer->company_name) : '',
                $s->package ? $s->package->name : '',
                $s->space ? $s->space->name : 'بدون مساحة',
                $s->start_date->format('Y-m-d'),
                $s->end_date->format('Y-m-d'),
                $s->status->value,
                $s->price_snapshot,
            ];
        }

        return $this->formatResponse($result, $headers, $rows, 'subscriptions_report', $request);
    }

    public function expenses(Request $request): JsonResponse|Response
    {
        $filters = $request->only(['from_date', 'to_date']);
        $result = $this->reportService->expenses($filters);

        $headers = ['#', 'التصنيف', 'البيان', 'المبلغ', 'تاريخ المصروف', 'طريقة الدفع'];
        $rows = [];
        foreach ($result['expenses'] as $e) {
            $rows[] = [
                $e->id,
                $e->category ? $e->category->name : 'غير مصنف',
                $e->description,
                $e->amount,
                $e->expense_date->format('Y-m-d'),
                $e->payment_method ? $e->payment_method->value : '',
            ];
        }

        return $this->formatResponse($result, $headers, $rows, 'expenses_report', $request);
    }

    public function receivables(Request $request): JsonResponse|Response
    {
        $filters = $request->only(['from_date', 'to_date']);
        $result = $this->reportService->receivables($filters);

        $headers = ['رقم الفاتورة', 'رمز العميل', 'اسم العميل', 'تاريخ الإصدار', 'تاريخ الاستحقاق', 'الإجمالي', 'المدفوع', 'المتبقي', 'أيام التأخير', 'فئة التعمير'];
        $rows = [];
        foreach ($result['invoices'] as $i) {
            $rows[] = [
                $i['invoice_number'],
                $i['customer_code'],
                $i['customer_name'],
                $i['issue_date'],
                $i['due_date'],
                $i['total_amount'],
                $i['paid_amount'],
                $i['remaining'],
                $i['days_overdue'],
                $i['aging_bucket'],
            ];
        }

        return $this->formatResponse($result, $headers, $rows, 'receivables_report', $request);
    }

    public function programParticipants(Request $request): JsonResponse|Response
    {
        $filters = $request->only(['program_id']);
        $result = $this->reportService->programParticipants($filters);

        $headers = ['البرنامج', 'رمز العميل', 'اسم العميل', 'الحالة', 'الرسم', 'الجلسات المحضورة'];
        $rows = [];
        foreach ($result['programs'] as $prog) {
            foreach ($prog['participants'] as $p) {
                $rows[] = [
                    $prog['title'],
                    $p['customer_code'],
                    $p['customer_name'],
                    $p['status'],
                    $p['fee_amount'],
                    $p['attended_sessions'],
                ];
            }
        }

        return $this->formatResponse($result, $headers, $rows, 'program_participants_report', $request);
    }
}


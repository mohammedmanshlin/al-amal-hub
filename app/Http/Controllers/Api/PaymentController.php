<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\RecordPaymentRequest;
use App\Http\Resources\PaymentResource;
use App\Models\Payment;
use App\Services\PaymentService;
use App\Services\PdfService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class PaymentController extends Controller
{
    public function __construct(
        protected PaymentService $paymentService,
        protected PdfService $pdfService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $filters = $request->only(['invoice_id', 'customer_id', 'payment_type', 'from_date', 'to_date']);
        $perPage = (int) $request->input('per_page', 15);

        $payments = $this->paymentService->list($filters, $perPage);

        return response()->json([
            'data' => PaymentResource::collection($payments->items()),
            'meta' => [
                'current_page' => $payments->currentPage(),
                'per_page' => $payments->perPage(),
                'total' => $payments->total(),
                'last_page' => $payments->lastPage(),
            ],
        ]);
    }

    public function show(int $id): JsonResponse
    {
        $payment = $this->paymentService->get($id);

        return response()->json([
            'data' => new PaymentResource($payment),
        ]);
    }

    public function store(RecordPaymentRequest $request): JsonResponse
    {
        $payment = $this->paymentService->recordPayment($request->validated(), $request->ip());

        return response()->json([
            'data' => new PaymentResource($payment),
            'message' => 'تم تسجيل العملية المالية بنجاح',
        ], 201);
    }

    public function pdf(int $id): Response
    {
        $payment = Payment::findOrFail($id);
        $pdf = $this->pdfService->generateReceiptPdf($payment);

        return response($pdf, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "inline; filename=\"receipt-{$payment->receipt_number}.pdf\"",
        ]);
    }
}


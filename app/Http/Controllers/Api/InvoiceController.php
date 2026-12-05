<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\BusinessRuleException;
use App\Http\Controllers\Controller;
use App\Http\Requests\CreateInvoiceRequest;
use App\Http\Requests\VoidInvoiceRequest;
use App\Http\Resources\InvoiceResource;
use App\Models\Invoice;
use App\Services\InvoiceService;
use App\Services\PdfService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class InvoiceController extends Controller
{
    public function __construct(
        protected InvoiceService $invoiceService,
        protected PdfService $pdfService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $filters = $request->only(['customer_id', 'status', 'from_date', 'to_date', 'overdue']);
        $perPage = (int) $request->input('per_page', 15);

        $invoices = $this->invoiceService->list($filters, $perPage);

        return response()->json([
            'data' => InvoiceResource::collection($invoices->items()),
            'meta' => [
                'current_page' => $invoices->currentPage(),
                'per_page' => $invoices->perPage(),
                'total' => $invoices->total(),
                'last_page' => $invoices->lastPage(),
            ],
        ]);
    }

    public function show(int $id): JsonResponse
    {
        $invoice = $this->invoiceService->get($id);

        return response()->json([
            'data' => new InvoiceResource($invoice),
        ]);
    }

    public function store(CreateInvoiceRequest $request): JsonResponse
    {
        $invoice = $this->invoiceService->createManual($request->validated(), $request->ip());

        return response()->json([
            'data' => new InvoiceResource($invoice),
            'message' => 'تم إنشاء الفاتورة بنجاح',
        ], 201);
    }

    /**
     * BR-020 & AC-022: عدم إمكان تعديل فاتورة صادرة
     */
    public function update(Request $request, int $id): JsonResponse
    {
        throw new BusinessRuleException('لا يمكن تعديل الفاتورة بعد إصدارها، التصحيح بإلغائها وإصدار فاتورة جديدة', 'INVOICE_IMMUTABLE', 422);
    }

    public function void(VoidInvoiceRequest $request, int $id): JsonResponse
    {
        $invoice = Invoice::findOrFail($id);
        $voided = $this->invoiceService->void($invoice, $request->validated('reason'), $request->ip());

        return response()->json([
            'data' => new InvoiceResource($voided),
            'message' => 'تم إلغاء الفاتورة بنجاح',
        ]);
    }

    public function pdf(int $id): Response
    {
        $invoice = Invoice::findOrFail($id);
        $pdf = $this->pdfService->generateInvoicePdf($invoice);

        return response($pdf, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "inline; filename=\"invoice-{$invoice->invoice_number}.pdf\"",
        ]);
    }
}


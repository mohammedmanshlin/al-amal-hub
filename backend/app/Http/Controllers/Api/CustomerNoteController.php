<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreCustomerNoteRequest;
use App\Models\Customer;
use App\Models\CustomerNote;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;

class CustomerNoteController extends Controller
{
    public function __construct(
        private readonly AuditLogger $auditLogger,
    ) {}

    /**
     * POST /api/customers/{id}/notes
     * Add a new follow-up note / interaction to the customer profile.
     */
    public function store(StoreCustomerNoteRequest $request, int $id): JsonResponse
    {
        $customer = Customer::findOrFail($id);
        $validated = $request->validated();

        $userId = $validated['user_id'] ?? ($request->header('X-User-Id') ? (int) $request->header('X-User-Id') : null);

        $note = $customer->notes()->create([
            'user_id' => $userId,
            'note_type' => $validated['note_type'],
            'content' => $validated['content'],
        ]);

        $this->auditLogger->record('note.created', 'customer_notes', $note->id, [
            'customer_id' => $customer->id,
            'note_type' => $note->note_type,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'تم إضافة الملاحظة إلى سجل العميل بنجاح.',
            'data' => $note,
        ], 201);
    }

    /**
     * DELETE /api/customer-notes/{noteId}
     * Delete a note from the customer profile.
     */
    public function destroy(int $noteId): JsonResponse
    {
        $note = CustomerNote::findOrFail($noteId);
        $customerId = $note->customer_id;
        $note->delete();

        $this->auditLogger->record('note.deleted', 'customer_notes', $noteId, [
            'customer_id' => $customerId,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'تم حذف الملاحظة بنجاح.',
        ]);
    }
}

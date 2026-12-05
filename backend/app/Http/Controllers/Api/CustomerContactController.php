<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreCustomerContactRequest;
use App\Http\Requests\UpdateCustomerContactRequest;
use App\Models\Customer;
use App\Models\CustomerContact;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class CustomerContactController extends Controller
{
    public function __construct(
        private readonly AuditLogger $auditLogger,
    ) {}

    /**
     * POST /api/customers/{id}/contacts
     * Add a new contact for a customer.
     */
    public function store(StoreCustomerContactRequest $request, int $id): JsonResponse
    {
        $customer = Customer::findOrFail($id);
        $validated = $request->validated();

        $contact = DB::transaction(function () use ($customer, $validated): CustomerContact {
            $hasExistingContacts = $customer->contacts()->exists();
            $isPrimary = array_key_exists('is_primary', $validated)
                ? (bool) $validated['is_primary']
                : ! $hasExistingContacts;

            if ($isPrimary) {
                $customer->contacts()->update(['is_primary' => false]);
            }

            return $customer->contacts()->create([
                'contact_name' => $validated['contact_name'],
                'position' => $validated['position'] ?? null,
                'phone' => $validated['phone'],
                'email' => $validated['email'] ?? null,
                'is_primary' => $isPrimary,
            ]);
        });

        $this->auditLogger->record('contact.created', 'customer_contacts', $contact->id, [
            'customer_id' => $customer->id,
            'contact_name' => $contact->contact_name,
            'is_primary' => $contact->is_primary,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'تم إضافة جهة الاتصال بنجاح.',
            'data' => $contact,
        ], 201);
    }

    /**
     * PUT /api/customer-contacts/{contactId}
     * Update a contact (including toggling primary contact).
     */
    public function update(UpdateCustomerContactRequest $request, int $contactId): JsonResponse
    {
        $contact = CustomerContact::findOrFail($contactId);
        $validated = $request->validated();

        $contact = DB::transaction(function () use ($contact, $validated): CustomerContact {
            if (! empty($validated['is_primary'])) {
                CustomerContact::where('customer_id', $contact->customer_id)
                    ->where('id', '!=', $contact->id)
                    ->update(['is_primary' => false]);
            }

            $contact->fill($validated);
            $contact->save();

            return $contact->refresh();
        });

        $this->auditLogger->record('contact.updated', 'customer_contacts', $contact->id, [
            'customer_id' => $contact->customer_id,
            'is_primary' => $contact->is_primary,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'تم تحديث بيانات جهة الاتصال بنجاح.',
            'data' => $contact,
        ]);
    }

    /**
     * PATCH /api/customer-contacts/{contactId}/primary
     * Mark a contact as the primary contact for its customer.
     */
    public function setPrimary(int $contactId): JsonResponse
    {
        $contact = CustomerContact::findOrFail($contactId);

        DB::transaction(function () use ($contact): void {
            CustomerContact::where('customer_id', $contact->customer_id)
                ->update(['is_primary' => false]);

            $contact->is_primary = true;
            $contact->save();
        });

        $this->auditLogger->record('contact.set_primary', 'customer_contacts', $contact->id, [
            'customer_id' => $contact->customer_id,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'تم تعيين جهة الاتصال الرئيسية بنجاح.',
            'data' => $contact->refresh(),
        ]);
    }

    /**
     * DELETE /api/customer-contacts/{contactId}
     * Remove a contact from a customer.
     */
    public function destroy(int $contactId): JsonResponse
    {
        $contact = CustomerContact::findOrFail($contactId);
        $customerId = $contact->customer_id;
        $wasPrimary = (bool) $contact->is_primary;

        DB::transaction(function () use ($contact, $customerId, $wasPrimary): void {
            $contact->delete();

            if ($wasPrimary) {
                $nextContact = CustomerContact::where('customer_id', $customerId)
                    ->orderBy('id')
                    ->first();

                if ($nextContact) {
                    $nextContact->is_primary = true;
                    $nextContact->save();
                }
            }
        });

        $this->auditLogger->record('contact.deleted', 'customer_contacts', $contactId, [
            'customer_id' => $customerId,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'تم حذف جهة الاتصال بنجاح.',
        ]);
    }
}

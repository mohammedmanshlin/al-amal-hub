<?php

namespace App\Services;

use App\Enums\CustomerRequestStatus;
use App\Exceptions\BusinessRuleException;
use App\Models\Customer;
use App\Models\CustomerRequest;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class CustomerRequestService
{
    public function list(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        $perPage = min(max($perPage, 1), 100);
        $query = CustomerRequest::with(['customer', 'package', 'handler']);

        if (! empty($filters['customer_id'])) {
            $query->where('customer_id', $filters['customer_id']);
        }

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['request_type'])) {
            $query->where('request_type', $filters['request_type']);
        }

        return $query->orderBy('id', 'desc')->paginate($perPage);
    }

    public function create(array $data, ?string $ipAddress = null): CustomerRequest
    {
        $customer = Customer::findOrFail($data['customer_id']);
        if (! $customer->is_active) {
            throw new BusinessRuleException('لا يمكن إنشاء طلب لعميل معطل', 'CUSTOMER_DEACTIVATED', 422);
        }

        return DB::transaction(function () use ($data, $ipAddress) {
            $request = CustomerRequest::create([
                'customer_id' => $data['customer_id'],
                'request_type' => $data['request_type'],
                'package_id' => $data['package_id'] ?? null,
                'details' => $data['details'] ?? null,
                'status' => CustomerRequestStatus::NEW,
                'handled_by' => $data['handled_by'] ?? null,
            ]);

            AuditLogger::log(
                action: 'CUSTOMER_REQUEST_CREATED',
                entityType: 'CustomerRequest',
                entityId: $request->id,
                newValues: [
                    'customer_id' => $request->customer_id,
                    'request_type' => $request->request_type->value,
                ],
                reason: 'إنشاء طلب عميل جديد',
                ipAddress: $ipAddress
            );

            return $request;
        });
    }

    public function update(CustomerRequest $customerRequest, array $data, ?string $ipAddress = null): CustomerRequest
    {
        return DB::transaction(function () use ($customerRequest, $data, $ipAddress) {
            $oldValues = $customerRequest->only(['package_id', 'details', 'handled_by']);

            $customerRequest->update([
                'package_id' => array_key_exists('package_id', $data) ? $data['package_id'] : $customerRequest->package_id,
                'details' => array_key_exists('details', $data) ? $data['details'] : $customerRequest->details,
                'handled_by' => array_key_exists('handled_by', $data) ? $data['handled_by'] : $customerRequest->handled_by,
            ]);

            AuditLogger::log(
                action: 'CUSTOMER_REQUEST_UPDATED',
                entityType: 'CustomerRequest',
                entityId: $customerRequest->id,
                oldValues: $oldValues,
                newValues: $customerRequest->only(['package_id', 'details', 'handled_by']),
                reason: 'تحديث بيانات طلب العميل',
                ipAddress: $ipAddress
            );

            return $customerRequest;
        });
    }

    public function changeStatus(CustomerRequest $customerRequest, CustomerRequestStatus $newStatus, ?int $handledBy = null, ?string $ipAddress = null): CustomerRequest
    {
        if (! $customerRequest->status->canTransitionTo($newStatus)) {
            throw new BusinessRuleException(
                "لا يمكن تغيير حالة الطلب من {$customerRequest->status->value} إلى {$newStatus->value}",
                'INVALID_TRANSITION',
                422
            );
        }

        return DB::transaction(function () use ($customerRequest, $newStatus, $handledBy, $ipAddress) {
            $oldStatus = $customerRequest->status->value;

            $customerRequest->status = $newStatus;
            if ($handledBy) {
                $customerRequest->handled_by = $handledBy;
            } elseif (! $customerRequest->handled_by) {
                $customerRequest->handled_by = Auth::id();
            }
            $customerRequest->save();

            AuditLogger::log(
                action: 'CUSTOMER_REQUEST_STATUS_CHANGED',
                entityType: 'CustomerRequest',
                entityId: $customerRequest->id,
                oldValues: ['status' => $oldStatus],
                newValues: ['status' => $newStatus->value, 'handled_by' => $customerRequest->handled_by],
                reason: 'تغيير حالة طلب العميل',
                ipAddress: $ipAddress
            );

            return $customerRequest;
        });
    }
}


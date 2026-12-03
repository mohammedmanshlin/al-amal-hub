<?php

namespace App\Services;

use App\Enums\CustomerType;
use App\Exceptions\BusinessRuleException;
use App\Models\Customer;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class CustomerService
{
    public function list(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        $perPage = min(max($perPage, 1), 100);
        $query = Customer::query();

        if (! empty($filters['search'])) {
            $s = '%' . $filters['search'] . '%';
            $query->where(function ($q) use ($s) {
                $q->where('full_name', 'like', $s)
                    ->orWhere('company_name', 'like', $s)
                    ->orWhere('contact_person', 'like', $s)
                    ->orWhere('customer_code', 'like', $s)
                    ->orWhere('phone', 'like', $s)
                    ->orWhere('email', 'like', $s)
                    ->orWhere('id_number', 'like', $s);
            });
        }

        if (! empty($filters['customer_type'])) {
            $query->where('customer_type', $filters['customer_type']);
        }

        if (isset($filters['is_active'])) {
            $query->where('is_active', filter_var($filters['is_active'], FILTER_VALIDATE_BOOLEAN));
        }

        return $query->orderBy('id', 'desc')->paginate($perPage);
    }

    public function checkDuplicates(?string $phone = null, ?string $idNumber = null, ?string $email = null, ?int $excludeId = null): array
    {
        $warnings = [];

        if (! empty($phone)) {
            $q = Customer::where('phone', $phone);
            if ($excludeId) {
                $q->where('id', '!=', $excludeId);
            }
            $existing = $q->pluck('customer_code')->toArray();
            if (! empty($existing)) {
                $warnings['phone'] = 'رقم الهاتف مستخدم مسبقاً لدى العميل: ' . implode(', ', $existing);
            }
        }

        if (! empty($idNumber)) {
            $q = Customer::where('id_number', $idNumber);
            if ($excludeId) {
                $q->where('id', '!=', $excludeId);
            }
            $existing = $q->pluck('customer_code')->toArray();
            if (! empty($existing)) {
                $warnings['id_number'] = 'رقم الهوية/السجل مستخدم مسبقاً لدى العميل: ' . implode(', ', $existing);
            }
        }

        if (! empty($email)) {
            $q = Customer::where('email', $email);
            if ($excludeId) {
                $q->where('id', '!=', $excludeId);
            }
            $existing = $q->pluck('customer_code')->toArray();
            if (! empty($existing)) {
                $warnings['email'] = 'البريد الإلكتروني مستخدم مسبقاً لدى العميل: ' . implode(', ', $existing);
            }
        }

        return $warnings;
    }

    public function create(array $data, ?string $ipAddress = null): array
    {
        return DB::transaction(function () use ($data, $ipAddress) {
            $code = $data['customer_code'] ?? NumberSequenceService::nextCustomerCode();

            $customer = Customer::create([
                'customer_code' => $code,
                'customer_type' => $data['customer_type'],
                'full_name' => $data['full_name'] ?? null,
                'company_name' => $data['company_name'] ?? null,
                'id_number' => $data['id_number'] ?? null,
                'contact_person' => $data['contact_person'] ?? null,
                'phone' => $data['phone'],
                'email' => $data['email'] ?? null,
                'address' => $data['address'] ?? null,
                'notes' => $data['notes'] ?? null,
                'is_active' => $data['is_active'] ?? true,
                'created_by' => Auth::id() ?? 1,
            ]);

            AuditLogger::log(
                action: 'CUSTOMER_CREATED',
                entityType: 'Customer',
                entityId: $customer->id,
                newValues: [
                    'customer_code' => $customer->customer_code,
                    'customer_type' => $customer->customer_type->value,
                    'phone' => $customer->phone,
                ],
                reason: 'إنشاء سجل عميل جديد',
                ipAddress: $ipAddress
            );

            $duplicateWarnings = $this->checkDuplicates(
                $customer->phone,
                $customer->id_number,
                $customer->email,
                $customer->id
            );

            return [
                'customer' => $customer,
                'duplicate_warnings' => $duplicateWarnings,
            ];
        });
    }

    public function update(Customer $customer, array $data, ?string $ipAddress = null): array
    {
        return DB::transaction(function () use ($customer, $data, $ipAddress) {
            $oldValues = $customer->only([
                'full_name', 'company_name', 'id_number', 'contact_person',
                'phone', 'email', 'address', 'notes'
            ]);

            $customer->update([
                'full_name' => array_key_exists('full_name', $data) ? $data['full_name'] : $customer->full_name,
                'company_name' => array_key_exists('company_name', $data) ? $data['company_name'] : $customer->company_name,
                'id_number' => array_key_exists('id_number', $data) ? $data['id_number'] : $customer->id_number,
                'contact_person' => array_key_exists('contact_person', $data) ? $data['contact_person'] : $customer->contact_person,
                'phone' => $data['phone'] ?? $customer->phone,
                'email' => array_key_exists('email', $data) ? $data['email'] : $customer->email,
                'address' => array_key_exists('address', $data) ? $data['address'] : $customer->address,
                'notes' => array_key_exists('notes', $data) ? $data['notes'] : $customer->notes,
            ]);

            AuditLogger::log(
                action: 'CUSTOMER_UPDATED',
                entityType: 'Customer',
                entityId: $customer->id,
                oldValues: $oldValues,
                newValues: $customer->only([
                    'full_name', 'company_name', 'id_number', 'contact_person',
                    'phone', 'email', 'address', 'notes'
                ]),
                reason: 'تحديث بيانات العميل',
                ipAddress: $ipAddress
            );

            $duplicateWarnings = $this->checkDuplicates(
                $customer->phone,
                $customer->id_number,
                $customer->email,
                $customer->id
            );

            return [
                'customer' => $customer,
                'duplicate_warnings' => $duplicateWarnings,
            ];
        });
    }

    public function deactivate(Customer $customer, ?string $ipAddress = null): Customer
    {
        return DB::transaction(function () use ($customer, $ipAddress) {
            $customer->is_active = false;
            $customer->save();

            AuditLogger::log(
                action: 'CUSTOMER_DEACTIVATED',
                entityType: 'Customer',
                entityId: $customer->id,
                newValues: ['is_active' => false],
                reason: 'تعطيل سجل العميل',
                ipAddress: $ipAddress
            );

            return $customer;
        });
    }

    public function activate(Customer $customer, ?string $ipAddress = null): Customer
    {
        return DB::transaction(function () use ($customer, $ipAddress) {
            $customer->is_active = true;
            $customer->save();

            AuditLogger::log(
                action: 'CUSTOMER_ACTIVATED',
                entityType: 'Customer',
                entityId: $customer->id,
                newValues: ['is_active' => true],
                reason: 'تفعيل سجل العميل',
                ipAddress: $ipAddress
            );

            return $customer;
        });
    }

    public function getProfile(Customer $customer): Customer
    {
        return $customer->load([
            'subscriptions.package',
            'contracts',
            'bookings.space',
            'registrations.program',
            'invoices.items',
            'requests',
        ]);
    }
}


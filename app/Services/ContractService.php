<?php

namespace App\Services;

use App\Enums\ContractStatus;
use App\Exceptions\BusinessRuleException;
use App\Models\Contract;
use App\Models\Customer;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class ContractService
{
    public function list(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        $perPage = min(max($perPage, 1), 100);
        $query = Contract::with(['customer', 'creator']);

        if (! empty($filters['customer_id'])) {
            $query->where('customer_id', $filters['customer_id']);
        }

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        return $query->orderBy('id', 'desc')->paginate($perPage);
    }

    public function create(array $data, ?string $ipAddress = null): Contract
    {
        $customer = Customer::findOrFail($data['customer_id']);
        if (! $customer->is_active) {
            throw new BusinessRuleException('لا يمكن إنشاء عقد لعميل معطل', 'CUSTOMER_DEACTIVATED', 422);
        }

        return DB::transaction(function () use ($data, $ipAddress) {
            $contractNumber = $data['contract_number'] ?? NumberSequenceService::nextContractNumber();

            $contract = Contract::create([
                'contract_number' => $contractNumber,
                'customer_id' => $data['customer_id'],
                'title' => $data['title'],
                'start_date' => $data['start_date'],
                'end_date' => $data['end_date'] ?? null,
                'terms_text' => $data['terms_text'] ?? null,
                'file_path' => null,
                'status' => ContractStatus::DRAFT,
                'created_by' => Auth::id() ?? 1,
            ]);

            AuditLogger::log(
                action: 'CONTRACT_CREATED',
                entityType: 'Contract',
                entityId: $contract->id,
                newValues: [
                    'contract_number' => $contract->contract_number,
                    'customer_id' => $contract->customer_id,
                ],
                reason: 'توثيق عقد جديد',
                ipAddress: $ipAddress
            );

            return $contract;
        });
    }

    public function update(Contract $contract, array $data, ?string $ipAddress = null): Contract
    {
        return DB::transaction(function () use ($contract, $data, $ipAddress) {
            $oldValues = $contract->only(['title', 'start_date', 'end_date', 'terms_text']);

            $contract->update([
                'title' => $data['title'] ?? $contract->title,
                'start_date' => $data['start_date'] ?? $contract->start_date,
                'end_date' => array_key_exists('end_date', $data) ? $data['end_date'] : $contract->end_date,
                'terms_text' => array_key_exists('terms_text', $data) ? $data['terms_text'] : $contract->terms_text,
            ]);

            AuditLogger::log(
                action: 'CONTRACT_UPDATED',
                entityType: 'Contract',
                entityId: $contract->id,
                oldValues: $oldValues,
                newValues: $contract->only(['title', 'start_date', 'end_date', 'terms_text']),
                reason: 'تحديث بيانات العقد',
                ipAddress: $ipAddress
            );

            return $contract;
        });
    }

    public function uploadFile(Contract $contract, UploadedFile $file, ?string $ipAddress = null): string
    {
        // D17: PDF only, max 10MB, stored on local private disk
        $path = $file->store('contracts', 'local');

        DB::transaction(function () use ($contract, $path, $ipAddress) {
            $oldPath = $contract->file_path;
            $contract->file_path = $path;
            $contract->save();

            AuditLogger::log(
                action: 'CONTRACT_FILE_UPLOADED',
                entityType: 'Contract',
                entityId: $contract->id,
                oldValues: ['file_path' => $oldPath],
                newValues: ['file_path' => $path],
                reason: 'رفع ملف العقد PDF',
                ipAddress: $ipAddress
            );
        });

        return $path;
    }

    public function changeStatus(Contract $contract, ContractStatus $newStatus, ?string $ipAddress = null): Contract
    {
        if (! $contract->status->canTransitionTo($newStatus)) {
            throw new BusinessRuleException(
                "لا يمكن تغيير حالة العقد من {$contract->status->value} إلى {$newStatus->value}",
                'INVALID_TRANSITION',
                422
            );
        }

        return DB::transaction(function () use ($contract, $newStatus, $ipAddress) {
            $oldStatus = $contract->status->value;
            $contract->status = $newStatus;
            $contract->save();

            AuditLogger::log(
                action: 'CONTRACT_STATUS_CHANGED',
                entityType: 'Contract',
                entityId: $contract->id,
                oldValues: ['status' => $oldStatus],
                newValues: ['status' => $newStatus->value],
                reason: 'تغيير حالة العقد',
                ipAddress: $ipAddress
            );

            return $contract;
        });
    }
}


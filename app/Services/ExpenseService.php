<?php

namespace App\Services;

use App\Enums\ExpenseStatus;
use App\Exceptions\BusinessRuleException;
use App\Models\Expense;
use App\Models\ExpenseCategory;
use Carbon\Carbon;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class ExpenseService
{
    // --- Expenses ---

    public function listExpenses(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        $perPage = min(max($perPage, 1), 100);
        $query = Expense::with(['category', 'creator']);

        if (! empty($filters['category_id'])) {
            $query->where('category_id', $filters['category_id']);
        }

        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['from_date'])) {
            $query->where('expense_date', '>=', $filters['from_date']);
        }

        if (! empty($filters['to_date'])) {
            $query->where('expense_date', '<=', $filters['to_date']);
        }

        return $query->orderBy('expense_date', 'desc')->orderBy('id', 'desc')->paginate($perPage);
    }

    public function getExpense(int $id): Expense
    {
        return Expense::with(['category', 'creator'])->findOrFail($id);
    }

    public function createExpense(array $data, ?string $ipAddress = null): Expense
    {
        return DB::transaction(function () use ($data, $ipAddress) {
            $expense = Expense::create([
                'category_id' => $data['category_id'],
                'expense_date' => Carbon::parse($data['expense_date'])->toDateString(),
                'amount' => $data['amount'],
                'description' => $data['description'],
                'payment_method' => $data['payment_method'] ?? null,
                'reference_no' => $data['reference_no'] ?? null,
                'status' => ExpenseStatus::ACTIVE,
                'created_by' => Auth::id() ?? 1,
            ]);

            AuditLogger::log(
                action: 'EXPENSE_CREATED',
                entityType: 'Expense',
                entityId: $expense->id,
                newValues: [
                    'category_id' => $expense->category_id,
                    'amount' => $expense->amount,
                    'description' => $expense->description,
                ],
                reason: 'تسجيل مصروف جديد',
                ipAddress: $ipAddress
            );

            return $expense->load(['category', 'creator']);
        });
    }

    public function updateExpense(Expense $expense, array $data, ?string $ipAddress = null): Expense
    {
        if ($expense->status === ExpenseStatus::VOID) {
            throw new BusinessRuleException('لا يمكن تعديل مصروف ملغي (VOID)', 'EXPENSE_VOID', 422);
        }

        return DB::transaction(function () use ($expense, $data, $ipAddress) {
            $oldValues = $expense->only(['category_id', 'expense_date', 'amount', 'description', 'payment_method', 'reference_no']);

            $expense->update([
                'category_id' => $data['category_id'] ?? $expense->category_id,
                'expense_date' => isset($data['expense_date']) ? Carbon::parse($data['expense_date'])->toDateString() : $expense->expense_date,
                'amount' => $data['amount'] ?? $expense->amount,
                'description' => $data['description'] ?? $expense->description,
                'payment_method' => array_key_exists('payment_method', $data) ? $data['payment_method'] : $expense->payment_method,
                'reference_no' => array_key_exists('reference_no', $data) ? $data['reference_no'] : $expense->reference_no,
            ]);

            AuditLogger::log(
                action: 'EXPENSE_UPDATED',
                entityType: 'Expense',
                entityId: $expense->id,
                oldValues: $oldValues,
                newValues: $expense->only(['category_id', 'expense_date', 'amount', 'description', 'payment_method', 'reference_no']),
                reason: 'تحديث بيانات المصروف',
                ipAddress: $ipAddress
            );

            return $expense->load(['category', 'creator']);
        });
    }

    public function voidExpense(Expense $expense, string $reason, ?string $ipAddress = null): Expense
    {
        if ($expense->status === ExpenseStatus::VOID) {
            throw new BusinessRuleException('المصروف ملغي بالفعل (VOID)', 'EXPENSE_ALREADY_VOID', 422);
        }

        if (empty(trim($reason))) {
            throw new BusinessRuleException('سبب إلغاء المصروف إلزامي', 'REASON_REQUIRED', 422);
        }

        return DB::transaction(function () use ($expense, $reason, $ipAddress) {
            $expense->status = ExpenseStatus::VOID;
            $expense->void_reason = $reason;
            $expense->save();

            AuditLogger::log(
                action: 'EXPENSE_VOIDED',
                entityType: 'Expense',
                entityId: $expense->id,
                newValues: ['status' => 'VOID', 'void_reason' => $reason],
                reason: $reason,
                ipAddress: $ipAddress
            );

            return $expense->load(['category', 'creator']);
        });
    }

    // --- Expense Categories ---

    public function listCategories(): Collection
    {
        return ExpenseCategory::all();
    }

    public function createCategory(array $data, ?string $ipAddress = null): ExpenseCategory
    {
        return DB::transaction(function () use ($data, $ipAddress) {
            $category = ExpenseCategory::create([
                'name' => $data['name'],
                'is_active' => $data['is_active'] ?? true,
            ]);

            AuditLogger::log(
                action: 'EXPENSE_CATEGORY_CREATED',
                entityType: 'ExpenseCategory',
                entityId: $category->id,
                newValues: ['name' => $category->name],
                reason: 'إضافة تصنيف مصروفات جديد',
                ipAddress: $ipAddress
            );

            return $category;
        });
    }

    public function updateCategory(ExpenseCategory $category, array $data, ?string $ipAddress = null): ExpenseCategory
    {
        return DB::transaction(function () use ($category, $data, $ipAddress) {
            $oldValues = $category->only(['name', 'is_active']);

            $category->update([
                'name' => $data['name'] ?? $category->name,
                'is_active' => array_key_exists('is_active', $data) ? $data['is_active'] : $category->is_active,
            ]);

            AuditLogger::log(
                action: 'EXPENSE_CATEGORY_UPDATED',
                entityType: 'ExpenseCategory',
                entityId: $category->id,
                oldValues: $oldValues,
                newValues: $category->only(['name', 'is_active']),
                reason: 'تحديث تصنيف المصروفات',
                ipAddress: $ipAddress
            );

            return $category;
        });
    }
}


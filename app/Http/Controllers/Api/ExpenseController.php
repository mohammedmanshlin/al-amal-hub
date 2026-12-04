<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\CreateExpenseRequest;
use App\Http\Requests\UpdateExpenseRequest;
use App\Http\Requests\VoidExpenseRequest;
use App\Http\Resources\ExpenseResource;
use App\Models\Expense;
use App\Services\ExpenseService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ExpenseController extends Controller
{
    public function __construct(
        protected ExpenseService $expenseService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $filters = $request->only(['category_id', 'status', 'from_date', 'to_date']);
        $perPage = (int) $request->input('per_page', 15);

        $expenses = $this->expenseService->listExpenses($filters, $perPage);

        return response()->json([
            'data' => ExpenseResource::collection($expenses->items()),
            'meta' => [
                'current_page' => $expenses->currentPage(),
                'per_page' => $expenses->perPage(),
                'total' => $expenses->total(),
                'last_page' => $expenses->lastPage(),
            ],
        ]);
    }

    public function show(int $id): JsonResponse
    {
        $expense = $this->expenseService->getExpense($id);

        return response()->json([
            'data' => new ExpenseResource($expense),
        ]);
    }

    public function store(CreateExpenseRequest $request): JsonResponse
    {
        $expense = $this->expenseService->createExpense($request->validated(), $request->ip());

        return response()->json([
            'data' => new ExpenseResource($expense),
            'message' => 'تم تسجيل المصروف بنجاح',
        ], 201);
    }

    public function update(UpdateExpenseRequest $request, int $id): JsonResponse
    {
        $expense = Expense::findOrFail($id);
        $updated = $this->expenseService->updateExpense($expense, $request->validated(), $request->ip());

        return response()->json([
            'data' => new ExpenseResource($updated),
            'message' => 'تم تحديث المصروف بنجاح',
        ]);
    }

    public function void(VoidExpenseRequest $request, int $id): JsonResponse
    {
        $expense = Expense::findOrFail($id);
        $voided = $this->expenseService->voidExpense($expense, $request->validated('reason'), $request->ip());

        return response()->json([
            'data' => new ExpenseResource($voided),
            'message' => 'تم إلغاء المصروف بنجاح',
        ]);
    }
}


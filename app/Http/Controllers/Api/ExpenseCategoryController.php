<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\CreateExpenseCategoryRequest;
use App\Http\Requests\UpdateExpenseCategoryRequest;
use App\Http\Resources\ExpenseCategoryResource;
use App\Models\ExpenseCategory;
use App\Services\ExpenseService;
use Illuminate\Http\JsonResponse;

class ExpenseCategoryController extends Controller
{
    public function __construct(
        protected ExpenseService $expenseService
    ) {}

    public function index(): JsonResponse
    {
        $categories = $this->expenseService->listCategories();

        return response()->json([
            'data' => ExpenseCategoryResource::collection($categories),
        ]);
    }

    public function show(int $id): JsonResponse
    {
        $category = ExpenseCategory::with('expenses')->findOrFail($id);

        return response()->json([
            'data' => new ExpenseCategoryResource($category),
        ]);
    }

    public function store(CreateExpenseCategoryRequest $request): JsonResponse
    {
        $category = $this->expenseService->createCategory($request->validated(), $request->ip());

        return response()->json([
            'data' => new ExpenseCategoryResource($category),
            'message' => 'تم إنشاء تصنيف المصروفات بنجاح',
        ], 201);
    }

    public function update(UpdateExpenseCategoryRequest $request, int $id): JsonResponse
    {
        $category = ExpenseCategory::findOrFail($id);
        $updated = $this->expenseService->updateCategory($category, $request->validated(), $request->ip());

        return response()->json([
            'data' => new ExpenseCategoryResource($updated),
            'message' => 'تم تحديث تصنيف المصروفات بنجاح',
        ]);
    }
}


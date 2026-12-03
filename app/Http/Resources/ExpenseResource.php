<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ExpenseResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'category_id' => $this->category_id,
            'expense_date' => $this->expense_date?->format('Y-m-d'),
            'amount' => (string) $this->amount,
            'description' => $this->description,
            'payment_method' => $this->payment_method?->value ?? $this->payment_method,
            'reference_no' => $this->reference_no,
            'status' => $this->status?->value ?? $this->status,
            'void_reason' => $this->void_reason,
            'created_by' => $this->created_by,
            'created_at' => $this->created_at?->format('Y-m-d H:i:s'),
            'category' => new ExpenseCategoryResource($this->whenLoaded('category')),
            'creator' => new UserResource($this->whenLoaded('creator')),
        ];
    }
}


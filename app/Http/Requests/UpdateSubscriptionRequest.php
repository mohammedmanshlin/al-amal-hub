<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateSubscriptionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'contract_id' => ['nullable', 'integer', 'exists:contracts,id'],
            'space_id' => ['nullable', 'integer', 'exists:spaces,id'],
            'seats' => ['nullable', 'integer', 'min:1'],
            'start_date' => ['nullable', 'date'],
        ];
    }
}


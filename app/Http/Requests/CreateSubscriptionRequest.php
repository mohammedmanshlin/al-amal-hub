<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class CreateSubscriptionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'customer_id' => ['required', 'integer', 'exists:customers,id'],
            'package_id' => ['required', 'integer', 'exists:packages,id'],
            'contract_id' => ['nullable', 'integer', 'exists:contracts,id'],
            'space_id' => ['nullable', 'integer', 'exists:spaces,id'],
            'seats' => ['nullable', 'integer', 'min:1'],
            'start_date' => ['required', 'date'],
        ];
    }
}


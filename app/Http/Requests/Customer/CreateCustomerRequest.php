<?php

namespace App\Http\Requests\Customer;

use App\Enums\CustomerType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CreateCustomerRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'customer_type' => ['required', Rule::enum(CustomerType::class)],
            'full_name' => ['required_if:customer_type,INDIVIDUAL', 'nullable', 'string', 'max:150'],
            'company_name' => ['required_if:customer_type,COMPANY', 'nullable', 'string', 'max:150'],
            'contact_person' => ['required_if:customer_type,COMPANY', 'nullable', 'string', 'max:150'],
            'phone' => ['required', 'string', 'max:30'],
            'id_number' => ['nullable', 'string', 'max:50'],
            'email' => ['nullable', 'email', 'max:190'],
            'address' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }
}


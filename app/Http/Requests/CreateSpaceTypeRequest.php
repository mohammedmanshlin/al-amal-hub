<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class CreateSpaceTypeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:100', 'unique:space_types,name'],
            'booking_mode' => ['required', 'string', 'in:EXCLUSIVE,PER_SEAT'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }
}


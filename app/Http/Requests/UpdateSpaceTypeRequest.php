<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateSpaceTypeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $typeId = $this->route('space_type')?->id ?? $this->route('space_type');

        return [
            'name' => ['sometimes', 'required', 'string', 'max:100', Rule::unique('space_types', 'name')->ignore($typeId)],
            'booking_mode' => ['sometimes', 'required', 'string', 'in:EXCLUSIVE,PER_SEAT'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }
}


<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class CreateSpaceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'code' => ['required', 'string', 'max:50', 'unique:spaces,code'],
            'name' => ['required', 'string', 'max:150'],
            'type_id' => ['required', 'integer', 'exists:space_types,id'],
            'service_id' => ['nullable', 'integer', 'exists:services,id'],
            'capacity' => ['required', 'integer', 'min:1'],
            'status' => ['nullable', 'string', 'in:ACTIVE,MAINTENANCE,INACTIVE'],
            'location' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
        ];
    }
}


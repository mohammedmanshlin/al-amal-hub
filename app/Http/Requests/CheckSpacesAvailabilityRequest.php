<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class CheckSpacesAvailabilityRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'start_at' => ['required', 'date'],
            'end_at' => ['required', 'date', 'after:start_at'],
            'seats' => ['nullable', 'integer', 'min:1'],
            'type_id' => ['nullable', 'integer', 'exists:space_types,id'],
        ];
    }
}


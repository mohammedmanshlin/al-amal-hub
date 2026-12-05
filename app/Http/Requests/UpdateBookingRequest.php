<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateBookingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'space_id' => ['sometimes', 'required', 'integer', 'exists:spaces,id'],
            'start_at' => ['sometimes', 'required', 'date'],
            'end_at' => ['sometimes', 'required', 'date', 'after:start_at'],
            'seats' => ['sometimes', 'required', 'integer', 'min:1'],
            'notes' => ['nullable', 'string'],
        ];
    }
}


<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class CreateBookingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'space_id' => ['required', 'integer', 'exists:spaces,id'],
            'customer_id' => ['nullable', 'integer', 'exists:customers,id'],
            'booking_type' => ['required', 'string', 'in:HOURLY,DAILY,WEEKLY,MONTHLY'],
            'start_at' => ['required_if:booking_type,HOURLY', 'nullable', 'date'],
            'end_at' => ['required_if:booking_type,HOURLY', 'nullable', 'date', 'after:start_at'],
            'start_date' => ['required_unless:booking_type,HOURLY', 'nullable', 'date'],
            'units' => ['nullable', 'integer', 'min:1'],
            'seats' => ['nullable', 'integer', 'min:1'],
            'notes' => ['nullable', 'string'],
        ];
    }
}


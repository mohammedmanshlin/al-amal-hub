<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class RecordAttendanceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'records' => ['required', 'array', 'min:1'],
            'records.*.registration_id' => ['required', 'integer', 'exists:program_registrations,id'],
            'records.*.attended' => ['required', 'boolean'],
        ];
    }
}


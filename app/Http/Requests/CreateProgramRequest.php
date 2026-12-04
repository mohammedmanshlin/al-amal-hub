<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class CreateProgramRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:200'],
            'program_type' => ['required', 'string', 'in:COURSE,WORKSHOP,EVENT,PROGRAM'],
            'description' => ['nullable', 'string'],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'capacity' => ['nullable', 'integer', 'min:1'],
            'fee' => ['nullable', 'numeric', 'min:0'],
            'instructor_name' => ['nullable', 'string', 'max:150'],
            'status' => ['nullable', 'string', 'in:DRAFT,OPEN,CLOSED,COMPLETED,CANCELLED'],
        ];
    }
}


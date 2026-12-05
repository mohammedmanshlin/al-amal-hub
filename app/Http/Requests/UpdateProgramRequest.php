<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateProgramRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'title' => ['sometimes', 'required', 'string', 'max:200'],
            'program_type' => ['sometimes', 'required', 'string', 'in:COURSE,WORKSHOP,EVENT,PROGRAM'],
            'description' => ['nullable', 'string'],
            'start_date' => ['sometimes', 'required', 'date'],
            'end_date' => ['sometimes', 'required', 'date'],
            'capacity' => ['nullable', 'integer', 'min:1'],
            'fee' => ['sometimes', 'required', 'numeric', 'min:0'],
            'instructor_name' => ['nullable', 'string', 'max:150'],
            'status' => ['sometimes', 'required', 'string', 'in:DRAFT,OPEN,CLOSED,COMPLETED,CANCELLED'],
        ];
    }
}


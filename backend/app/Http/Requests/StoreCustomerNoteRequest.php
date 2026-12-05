<?php

namespace App\Http\Requests;

use App\Models\CustomerNote;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreCustomerNoteRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'note_type' => ['required', 'string', Rule::in(CustomerNote::NOTE_TYPES)],
            'content' => ['required', 'string', 'min:3', 'max:5000'],
            'user_id' => ['nullable', 'integer', 'min:1'],
        ];
    }

    public function messages(): array
    {
        return [
            'note_type.required' => 'نوع التفاعل مطلوب.',
            'note_type.in' => 'نوع التفاعل غير صالح. القيم المسموحة: اتصال، اجتماع، ملاحظة عامة.',
            'content.required' => 'نص الملاحظة أو تفاصيل المتابعة مطلوب.',
            'content.min' => 'يجب أن لا يقل نص الملاحظة عن 3 أحرف.',
        ];
    }
}

<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateCustomerContactRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'contact_name' => ['sometimes', 'required', 'string', 'min:2', 'max:255'],
            'position' => ['nullable', 'string', 'max:150'],
            'phone' => ['sometimes', 'required', 'string', 'min:6', 'max:30'],
            'email' => ['nullable', 'email:rfc', 'max:255'],
            'is_primary' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'contact_name.required' => 'اسم الشخص المفوّض أو المسؤول مطلوب.',
            'phone.required' => 'رقم الهاتف المباشر مطلوب.',
            'email.email' => 'صيغة البريد الإلكتروني غير صحيحة.',
        ];
    }
}

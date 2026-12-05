<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreCustomerContactRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'contact_name' => ['required', 'string', 'min:2', 'max:255'],
            'position' => ['nullable', 'string', 'max:150'],
            'phone' => ['required', 'string', 'min:6', 'max:30'],
            'email' => ['nullable', 'email:rfc', 'max:255'],
            'is_primary' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'contact_name.required' => 'اسم الشخص المفوّض أو المسؤول مطلوب.',
            'contact_name.min' => 'يجب أن لا يقل اسم جهة الاتصال عن حرفين.',
            'phone.required' => 'رقم الهاتف المباشر مطلوب.',
            'phone.min' => 'رقم الهاتف المباشر قصير جدًا.',
            'email.email' => 'صيغة البريد الإلكتروني غير صحيحة.',
        ];
    }
}

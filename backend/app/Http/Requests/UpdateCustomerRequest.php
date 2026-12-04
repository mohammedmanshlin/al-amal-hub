<?php

namespace App\Http\Requests;

use App\Models\Customer;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateCustomerRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'required', 'string', 'min:2', 'max:255'],
            'type' => ['sometimes', 'required', 'string', Rule::in(Customer::TYPES)],
            'phone' => ['sometimes', 'required', 'string', 'min:6', 'max:30'],
            'email' => ['nullable', 'email:rfc', 'max:255'],
            'national_id_or_cr' => ['nullable', 'string', 'max:50'],
            'sector' => ['nullable', 'string', 'max:150'],
            'status' => ['sometimes', 'required', 'string', Rule::in(Customer::STATUSES)],
            'address' => ['nullable', 'string', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'اسم العميل مطلوب.',
            'name.min' => 'يجب أن لا يقل اسم العميل عن حرفين.',
            'type.in' => 'تصنيف العميل غير صالح.',
            'phone.required' => 'رقم الهاتف الأساسي مطلوب.',
            'phone.min' => 'رقم الهاتف قصير جدًا.',
            'email.email' => 'صيغة البريد الإلكتروني غير صحيحة.',
            'status.in' => 'حالة العميل غير صالحة.',
        ];
    }
}

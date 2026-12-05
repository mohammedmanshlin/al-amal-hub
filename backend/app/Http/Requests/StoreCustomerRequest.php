<?php

namespace App\Http\Requests;

use App\Models\Customer;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreCustomerRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:255'],
            'type' => ['required', 'string', Rule::in(Customer::TYPES)],
            'phone' => ['required', 'string', 'min:6', 'max:30'],
            'email' => ['nullable', 'email:rfc', 'max:255'],
            'national_id_or_cr' => ['nullable', 'string', 'max:50'],
            'sector' => ['nullable', 'string', 'max:150'],
            'status' => ['sometimes', 'string', Rule::in(Customer::STATUSES)],
            'address' => ['nullable', 'string', 'max:1000'],
            'created_by' => ['nullable', 'integer', 'min:1'],

            // Optional nested contacts (typically for startup / organization)
            'contacts' => ['sometimes', 'array'],
            'contacts.*.contact_name' => ['required_with:contacts', 'string', 'min:2', 'max:255'],
            'contacts.*.position' => ['nullable', 'string', 'max:150'],
            'contacts.*.phone' => ['required_with:contacts', 'string', 'min:6', 'max:30'],
            'contacts.*.email' => ['nullable', 'email:rfc', 'max:255'],
            'contacts.*.is_primary' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'اسم العميل مطلوب.',
            'name.min' => 'يجب أن لا يقل اسم العميل عن حرفين.',
            'type.required' => 'تصنيف العميل مطلوب.',
            'type.in' => 'تصنيف العميل غير صالح. القيم المسموحة: فرد، شركة ناشئة، جهة/مؤسسة، متدرب.',
            'phone.required' => 'رقم الهاتف الأساسي مطلوب.',
            'phone.min' => 'رقم الهاتف قصير جدًا.',
            'email.email' => 'صيغة البريد الإلكتروني غير صحيحة.',
            'status.in' => 'حالة العميل غير صالحة.',
            'contacts.*.contact_name.required_with' => 'اسم جهة الاتصال مطلوب.',
            'contacts.*.phone.required_with' => 'رقم هاتف جهة الاتصال مطلوب.',
            'contacts.*.email.email' => 'صيغة البريد الإلكتروني لجهة الاتصال غير صحيحة.',
        ];
    }
}

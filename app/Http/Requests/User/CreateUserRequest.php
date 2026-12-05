<?php

namespace App\Http\Requests\User;

use Illuminate\Foundation\Http\FormRequest;

class CreateUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'full_name' => 'required|string|max:150',
            'job_title' => 'nullable|string|max:100',
            'phone' => 'nullable|string|max:30',
            'email' => 'required|email|max:190|unique:users,email',
            'username' => 'required|string|max:60|unique:users,username',
            'password' => 'required|string|min:8',
            'role_id' => 'required|exists:roles,id',
            'is_active' => 'nullable|boolean',
        ];
    }
}


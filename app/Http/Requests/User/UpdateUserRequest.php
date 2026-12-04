<?php

namespace App\Http\Requests\User;

use Illuminate\Foundation\Http\FormRequest;

class UpdateUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $userId = $this->route('id');

        return [
            'full_name' => 'sometimes|required|string|max:150',
            'job_title' => 'nullable|string|max:100',
            'phone' => 'nullable|string|max:30',
            'email' => 'sometimes|required|email|max:190|unique:users,email,' . $userId,
            'username' => 'sometimes|required|string|max:60|unique:users,username,' . $userId,
            'role_id' => 'sometimes|required|exists:roles,id',
        ];
    }
}


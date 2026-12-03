<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'full_name' => $this->full_name,
            'job_title' => $this->job_title,
            'phone' => $this->phone,
            'email' => $this->email,
            'username' => $this->username,
            'role_id' => $this->role_id,
            'role' => [
                'id' => $this->role?->id,
                'name' => $this->role?->name,
                'description' => $this->role?->description,
            ],
            'is_active' => $this->is_active,
            'failed_login_attempts' => $this->failed_login_attempts,
            'locked_until' => $this->locked_until?->format('Y-m-d H:i:s'),
            'last_login_at' => $this->last_login_at?->format('Y-m-d H:i:s'),
            'created_at' => $this->created_at?->format('Y-m-d H:i:s'),
            'updated_at' => $this->updated_at?->format('Y-m-d H:i:s'),
        ];
    }
}


<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProgramRegistrationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'program_id' => $this->program_id,
            'customer_id' => $this->customer_id,
            'status' => $this->status?->value ?? $this->status,
            'fee_amount' => (string) $this->fee_amount,
            'registered_at' => $this->registered_at?->format('Y-m-d H:i:s'),
            'created_by' => $this->created_by,
            'customer' => new CustomerResource($this->whenLoaded('customer')),
            'program' => new ProgramResource($this->whenLoaded('program')),
            'attendance' => SessionAttendanceResource::collection($this->whenLoaded('attendance')),
        ];
    }
}


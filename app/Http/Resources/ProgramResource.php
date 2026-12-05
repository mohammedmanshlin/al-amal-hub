<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProgramResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'program_type' => $this->program_type?->value ?? $this->program_type,
            'description' => $this->description,
            'start_date' => $this->start_date?->format('Y-m-d'),
            'end_date' => $this->end_date?->format('Y-m-d'),
            'capacity' => $this->capacity !== null ? (int) $this->capacity : null,
            'fee' => (string) $this->fee,
            'instructor_name' => $this->instructor_name,
            'status' => $this->status?->value ?? $this->status,
            'created_by' => $this->created_by,
            'created_at' => $this->created_at?->format('Y-m-d H:i:s'),
            'updated_at' => $this->updated_at?->format('Y-m-d H:i:s'),
            'creator' => new UserResource($this->whenLoaded('creator')),
            'sessions' => ProgramSessionResource::collection($this->whenLoaded('sessions')),
            'registrations' => ProgramRegistrationResource::collection($this->whenLoaded('registrations')),
        ];
    }
}


<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SessionAttendanceResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'session_id' => $this->session_id,
            'registration_id' => $this->registration_id,
            'attended' => (bool) $this->attended,
            'marked_by' => $this->marked_by,
            'marked_at' => $this->marked_at?->format('Y-m-d H:i:s'),
            'registration' => new ProgramRegistrationResource($this->whenLoaded('registration')),
            'marker' => new UserResource($this->whenLoaded('marker')),
        ];
    }
}


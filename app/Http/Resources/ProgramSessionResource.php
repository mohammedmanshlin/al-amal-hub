<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProgramSessionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'program_id' => $this->program_id,
            'title' => $this->title,
            'start_at' => $this->start_at?->format('Y-m-d H:i:s'),
            'end_at' => $this->end_at?->format('Y-m-d H:i:s'),
            'space_id' => $this->space_id,
            'status' => $this->status?->value ?? $this->status,
            'cancel_reason' => $this->cancel_reason,
            'space' => new SpaceResource($this->whenLoaded('space')),
            'generated_booking' => new BookingResource($this->whenLoaded('generatedBooking')),
            'attendance' => SessionAttendanceResource::collection($this->whenLoaded('attendance')),
        ];
    }
}


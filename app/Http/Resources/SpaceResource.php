<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SpaceResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'name' => $this->name,
            'type_id' => $this->type_id,
            'service_id' => $this->service_id,
            'capacity' => (int) $this->capacity,
            'status' => $this->status?->value ?? $this->status,
            'location' => $this->location,
            'description' => $this->description,
            'created_at' => $this->created_at?->format('Y-m-d H:i:s'),
            'updated_at' => $this->updated_at?->format('Y-m-d H:i:s'),
            'type' => new SpaceTypeResource($this->whenLoaded('type')),
            'service' => $this->whenLoaded('service'),
        ];
    }
}


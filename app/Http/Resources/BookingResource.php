<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class BookingResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'space_id' => $this->space_id,
            'customer_id' => $this->customer_id,
            'source' => $this->source?->value ?? $this->source,
            'subscription_id' => $this->subscription_id,
            'program_session_id' => $this->program_session_id,
            'package_id' => $this->package_id,
            'booking_type' => $this->booking_type?->value ?? $this->booking_type,
            'units' => (int) $this->units,
            'start_at' => $this->start_at?->format('Y-m-d H:i:s'),
            'end_at' => $this->end_at?->format('Y-m-d H:i:s'),
            'seats' => (int) $this->seats,
            'status' => $this->status?->value ?? $this->status,
            'price_snapshot' => (string) $this->price_snapshot,
            'notes' => $this->notes,
            'cancel_reason' => $this->cancel_reason,
            'confirmed_by' => $this->confirmed_by,
            'confirmed_at' => $this->confirmed_at?->format('Y-m-d H:i:s'),
            'created_by' => $this->created_by,
            'created_at' => $this->created_at?->format('Y-m-d H:i:s'),
            'updated_at' => $this->updated_at?->format('Y-m-d H:i:s'),
            'space' => new SpaceResource($this->whenLoaded('space')),
            'customer' => new CustomerResource($this->whenLoaded('customer')),
            'package' => $this->whenLoaded('package'),
            'subscription' => $this->whenLoaded('subscription'),
        ];
    }
}


<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SubscriptionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'customer_id' => $this->customer_id,
            'package_id' => $this->package_id,
            'contract_id' => $this->contract_id,
            'space_id' => $this->space_id,
            'seats' => (int) $this->seats,
            'start_date' => $this->start_date?->format('Y-m-d'),
            'end_date' => $this->end_date?->format('Y-m-d'),
            'status' => $this->status?->value ?? $this->status,
            'price_snapshot' => (string) $this->price_snapshot,
            'renewed_from_id' => $this->renewed_from_id,
            'cancel_reason' => $this->cancel_reason,
            'created_by' => $this->created_by,
            'created_at' => $this->created_at?->format('Y-m-d H:i:s'),
            'updated_at' => $this->updated_at?->format('Y-m-d H:i:s'),
            'customer' => new CustomerResource($this->whenLoaded('customer')),
            'package' => $this->whenLoaded('package'),
            'space' => new SpaceResource($this->whenLoaded('space')),
            'contract' => $this->whenLoaded('contract'),
            'bookings' => BookingResource::collection($this->whenLoaded('bookings')),
            'renewed_from' => new SubscriptionResource($this->whenLoaded('renewedFrom')),
            'renewals' => SubscriptionResource::collection($this->whenLoaded('renewals')),
        ];
    }
}


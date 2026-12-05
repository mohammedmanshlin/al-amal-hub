<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CustomerResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'customer_code' => $this->customer_code,
            'customer_type' => $this->customer_type?->value ?? $this->customer_type,
            'full_name' => $this->full_name,
            'company_name' => $this->company_name,
            'id_number' => $this->id_number,
            'contact_person' => $this->contact_person,
            'phone' => $this->phone,
            'email' => $this->email,
            'address' => $this->address,
            'notes' => $this->notes,
            'is_active' => $this->is_active,
            'created_by' => $this->created_by,
            'created_at' => $this->created_at?->format('Y-m-d H:i:s'),
            'updated_at' => $this->updated_at?->format('Y-m-d H:i:s'),
            'subscriptions' => $this->whenLoaded('subscriptions'),
            'contracts' => $this->whenLoaded('contracts'),
            'bookings' => $this->whenLoaded('bookings'),
            'registrations' => $this->whenLoaded('registrations'),
            'invoices' => $this->whenLoaded('invoices'),
            'requests' => $this->whenLoaded('requests'),
        ];
    }
}


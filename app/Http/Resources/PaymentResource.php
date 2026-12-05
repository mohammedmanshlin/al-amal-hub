<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PaymentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'receipt_number' => $this->receipt_number,
            'invoice_id' => $this->invoice_id,
            'payment_type' => $this->payment_type?->value ?? $this->payment_type,
            'amount' => (string) $this->amount,
            'payment_method' => $this->payment_method?->value ?? $this->payment_method,
            'reference_no' => $this->reference_no,
            'paid_at' => $this->paid_at?->format('Y-m-d H:i:s'),
            'notes' => $this->notes,
            'received_by' => $this->received_by,
            'created_at' => $this->created_at?->format('Y-m-d H:i:s'),
            'invoice' => new InvoiceResource($this->whenLoaded('invoice')),
            'receiver' => new UserResource($this->whenLoaded('receiver')),
        ];
    }
}


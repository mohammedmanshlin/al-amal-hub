<?php

namespace App\Models;

use App\Enums\CustomerRequestStatus;
use App\Enums\CustomerRequestType;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CustomerRequest extends Model
{
    use HasFactory;

    protected $fillable = [
        'customer_id',
        'request_type',
        'package_id',
        'details',
        'status',
        'handled_by',
    ];

    protected $casts = [
        'request_type' => CustomerRequestType::class,
        'status' => CustomerRequestStatus::class,
    ];

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function package(): BelongsTo
    {
        return $this->belongsTo(Package::class);
    }

    public function handler(): BelongsTo
    {
        return $this->belongsTo(User::class, 'handled_by');
    }
}


<?php

namespace App\Models;

use App\Enums\BookingSource;
use App\Enums\BookingStatus;
use App\Enums\BookingType;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Booking extends Model
{
    use HasFactory;

    protected $fillable = [
        'space_id',
        'customer_id',
        'source',
        'subscription_id',
        'program_session_id',
        'package_id',
        'booking_type',
        'units',
        'start_at',
        'end_at',
        'seats',
        'status',
        'price_snapshot',
        'notes',
        'cancel_reason',
        'confirmed_by',
        'confirmed_at',
        'created_by',
    ];

    protected $casts = [
        'source' => BookingSource::class,
        'booking_type' => BookingType::class,
        'status' => BookingStatus::class,
        'units' => 'integer',
        'seats' => 'integer',
        'price_snapshot' => 'decimal:2',
        'start_at' => 'datetime',
        'end_at' => 'datetime',
        'confirmed_at' => 'datetime',
    ];

    public function space(): BelongsTo
    {
        return $this->belongsTo(Space::class);
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function subscription(): BelongsTo
    {
        return $this->belongsTo(Subscription::class);
    }

    public function programSession(): BelongsTo
    {
        return $this->belongsTo(ProgramSession::class);
    }

    public function package(): BelongsTo
    {
        return $this->belongsTo(Package::class);
    }

    public function confirmer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'confirmed_by');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function invoiceItems(): HasMany
    {
        return $this->hasMany(InvoiceItem::class);
    }
}


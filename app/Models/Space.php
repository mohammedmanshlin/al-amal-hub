<?php

namespace App\Models;

use App\Enums\SpaceStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Space extends Model
{
    use HasFactory;

    public const UPDATED_AT = null;

    protected $fillable = [
        'code',
        'name',
        'type_id',
        'service_id',
        'capacity',
        'status',
        'location',
        'description',
    ];

    protected $casts = [
        'capacity' => 'integer',
        'status' => SpaceStatus::class,
    ];

    public function type(): BelongsTo
    {
        return $this->belongsTo(SpaceType::class, 'type_id');
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }

    public function subscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class);
    }

    public function programSessions(): HasMany
    {
        return $this->hasMany(ProgramSession::class);
    }
}


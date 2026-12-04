<?php

namespace App\Models;

use App\Enums\SpaceBookingMode;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SpaceType extends Model
{
    use HasFactory;

    public $timestamps = false;

    protected $fillable = [
        'name',
        'booking_mode',
        'is_active',
    ];

    protected $casts = [
        'booking_mode' => SpaceBookingMode::class,
        'is_active' => 'boolean',
    ];

    public function spaces(): HasMany
    {
        return $this->hasMany(Space::class, 'type_id');
    }
}


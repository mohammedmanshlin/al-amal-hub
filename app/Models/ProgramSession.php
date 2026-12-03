<?php

namespace App\Models;

use App\Enums\ProgramSessionStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class ProgramSession extends Model
{
    use HasFactory;

    public $timestamps = false;

    protected $fillable = [
        'program_id',
        'title',
        'start_at',
        'end_at',
        'space_id',
        'status',
        'cancel_reason',
    ];

    protected $casts = [
        'start_at' => 'datetime',
        'end_at' => 'datetime',
        'status' => ProgramSessionStatus::class,
    ];

    public function program(): BelongsTo
    {
        return $this->belongsTo(Program::class);
    }

    public function space(): BelongsTo
    {
        return $this->belongsTo(Space::class);
    }

    public function generatedBooking(): HasOne
    {
        return $this->hasOne(Booking::class, 'program_session_id');
    }

    public function attendance(): HasMany
    {
        return $this->hasMany(SessionAttendance::class, 'session_id');
    }
}


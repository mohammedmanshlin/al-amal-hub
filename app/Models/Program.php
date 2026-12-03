<?php

namespace App\Models;

use App\Enums\ProgramStatus;
use App\Enums\ProgramType;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Program extends Model
{
    use HasFactory;

    protected $fillable = [
        'title',
        'program_type',
        'description',
        'start_date',
        'end_date',
        'capacity',
        'fee',
        'instructor_name',
        'status',
        'created_by',
    ];

    protected $casts = [
        'program_type' => ProgramType::class,
        'status' => ProgramStatus::class,
        'start_date' => 'date',
        'end_date' => 'date',
        'capacity' => 'integer',
        'fee' => 'decimal:2',
    ];

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function sessions(): HasMany
    {
        return $this->hasMany(ProgramSession::class);
    }

    public function registrations(): HasMany
    {
        return $this->hasMany(ProgramRegistration::class);
    }
}


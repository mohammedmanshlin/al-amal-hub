<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

class Customer extends Model
{
    use SoftDeletes;

    public const TYPES = [
        'individual',
        'startup',
        'organization',
        'trainee',
    ];

    public const STATUSES = [
        'active',
        'lead',
        'suspended',
        'archived',
    ];

    protected $table = 'customers';

    protected $fillable = [
        'customer_code',
        'name',
        'type',
        'phone',
        'email',
        'national_id_or_cr',
        'sector',
        'status',
        'address',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'created_by' => 'integer',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
            'deleted_at' => 'datetime',
        ];
    }

    public function contacts(): HasMany
    {
        return $this->hasMany(CustomerContact::class, 'customer_id')
            ->orderByDesc('is_primary')
            ->orderBy('id');
    }

    public function primaryContact(): HasOne
    {
        return $this->hasOne(CustomerContact::class, 'customer_id')
            ->where('is_primary', true);
    }

    public function notes(): HasMany
    {
        return $this->hasMany(CustomerNote::class, 'customer_id')
            ->orderByDesc('created_at')
            ->orderByDesc('id');
    }

    public function scopeSearch(Builder $query, ?string $term): Builder
    {
        $term = trim((string) $term);

        if ($term === '') {
            return $query;
        }

        return $query->where(function (Builder $q) use ($term): void {
            $like = "%{$term}%";
            $q->where('name', 'like', $like)
                ->orWhere('phone', 'like', $like)
                ->orWhere('email', 'like', $like)
                ->orWhere('customer_code', 'like', $like);
        });
    }

    public function scopeOfType(Builder $query, ?string $type): Builder
    {
        if ($type && in_array($type, self::TYPES, true)) {
            $query->where('type', $type);
        }

        return $query;
    }

    public function scopeOfStatus(Builder $query, ?string $status): Builder
    {
        if ($status && in_array($status, self::STATUSES, true)) {
            $query->where('status', $status);
        }

        return $query;
    }
}

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class NumberSequence extends Model
{
    use HasFactory;

    public $timestamps = false;
    protected $primaryKey = 'seq_key';
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'seq_key',
        'current_value',
    ];

    protected $casts = [
        'current_value' => 'integer',
    ];
}


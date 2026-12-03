<?php

namespace App\Enums;

enum ProgramSessionStatus: string
{
    case ACTIVE = 'ACTIVE';
    case CANCELLED = 'CANCELLED';

    public function canTransitionTo(self $target): bool
    {
        return match ($this) {
            self::ACTIVE => $target === self::CANCELLED,
            self::CANCELLED => false,
        };
    }
}


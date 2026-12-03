<?php

namespace App\Enums;

enum BookingStatus: string
{
    case PENDING = 'PENDING';
    case CONFIRMED = 'CONFIRMED';
    case REJECTED = 'REJECTED';
    case CANCELLED = 'CANCELLED';

    public function canTransitionTo(self $target): bool
    {
        return match ($this) {
            self::PENDING => in_array($target, [self::CONFIRMED, self::REJECTED, self::CANCELLED], true),
            self::CONFIRMED => $target === self::CANCELLED,
            self::REJECTED, self::CANCELLED => false,
        };
    }
}


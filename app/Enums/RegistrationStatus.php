<?php

namespace App\Enums;

enum RegistrationStatus: string
{
    case PENDING = 'PENDING';
    case CONFIRMED = 'CONFIRMED';
    case WAITLISTED = 'WAITLISTED';
    case CANCELLED = 'CANCELLED';

    public function canTransitionTo(self $target): bool
    {
        return match ($this) {
            self::PENDING => in_array($target, [self::CONFIRMED, self::WAITLISTED, self::CANCELLED], true),
            self::WAITLISTED => in_array($target, [self::CONFIRMED, self::CANCELLED], true),
            self::CONFIRMED => $target === self::CANCELLED,
            self::CANCELLED => false,
        };
    }
}


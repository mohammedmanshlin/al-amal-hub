<?php

namespace App\Enums;

enum SubscriptionStatus: string
{
    case PENDING = 'PENDING';
    case ACTIVE = 'ACTIVE';
    case SUSPENDED = 'SUSPENDED';
    case EXPIRED = 'EXPIRED';
    case CANCELLED = 'CANCELLED';

    public function canTransitionTo(self $target): bool
    {
        return match ($this) {
            self::PENDING => in_array($target, [self::ACTIVE, self::CANCELLED], true),
            self::ACTIVE => in_array($target, [self::SUSPENDED, self::EXPIRED, self::CANCELLED], true),
            self::SUSPENDED => in_array($target, [self::ACTIVE, self::CANCELLED], true),
            self::EXPIRED, self::CANCELLED => false,
        };
    }
}


<?php

namespace App\Enums;

enum CustomerRequestStatus: string
{
    case NEW = 'NEW';
    case IN_REVIEW = 'IN_REVIEW';
    case APPROVED = 'APPROVED';
    case REJECTED = 'REJECTED';
    case CLOSED = 'CLOSED';

    public function canTransitionTo(self $target): bool
    {
        return match ($this) {
            self::NEW => in_array($target, [self::IN_REVIEW, self::CLOSED], true),
            self::IN_REVIEW => in_array($target, [self::APPROVED, self::REJECTED, self::CLOSED], true),
            self::APPROVED, self::REJECTED => $target === self::CLOSED,
            self::CLOSED => false,
        };
    }
}


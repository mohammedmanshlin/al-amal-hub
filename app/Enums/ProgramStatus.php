<?php

namespace App\Enums;

enum ProgramStatus: string
{
    case DRAFT = 'DRAFT';
    case OPEN = 'OPEN';
    case CLOSED = 'CLOSED';
    case COMPLETED = 'COMPLETED';
    case CANCELLED = 'CANCELLED';

    public function canTransitionTo(self $target): bool
    {
        return match ($this) {
            self::DRAFT => in_array($target, [self::OPEN, self::CANCELLED], true),
            self::OPEN => in_array($target, [self::CLOSED, self::CANCELLED], true),
            self::CLOSED => in_array($target, [self::COMPLETED, self::CANCELLED], true),
            self::COMPLETED, self::CANCELLED => false,
        };
    }
}


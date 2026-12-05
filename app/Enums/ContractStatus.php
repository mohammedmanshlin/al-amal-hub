<?php

namespace App\Enums;

enum ContractStatus: string
{
    case DRAFT = 'DRAFT';
    case ACTIVE = 'ACTIVE';
    case EXPIRED = 'EXPIRED';
    case TERMINATED = 'TERMINATED';

    public function canTransitionTo(self $target): bool
    {
        return match ($this) {
            self::DRAFT => $target === self::ACTIVE,
            self::ACTIVE => in_array($target, [self::EXPIRED, self::TERMINATED], true),
            self::EXPIRED, self::TERMINATED => false,
        };
    }
}


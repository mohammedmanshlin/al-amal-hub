<?php

namespace App\Enums;

enum ExpenseStatus: string
{
    case ACTIVE = 'ACTIVE';
    case VOID = 'VOID';

    public function canTransitionTo(self $target): bool
    {
        return match ($this) {
            self::ACTIVE => $target === self::VOID,
            self::VOID => false,
        };
    }
}


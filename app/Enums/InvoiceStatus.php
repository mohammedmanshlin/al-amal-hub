<?php

namespace App\Enums;

enum InvoiceStatus: string
{
    case ISSUED = 'ISSUED';
    case PARTIALLY_PAID = 'PARTIALLY_PAID';
    case PAID = 'PAID';
    case VOID = 'VOID';

    public function canTransitionTo(self $target): bool
    {
        if ($this === self::VOID) {
            return false;
        }

        return true;
    }
}


<?php

namespace App\Enums;

enum PaymentType: string
{
    case PAYMENT = 'PAYMENT';
    case REFUND = 'REFUND';
}


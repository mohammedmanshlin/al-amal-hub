<?php

namespace App\Enums;

enum CustomerRequestType: string
{
    case SUBSCRIPTION = 'SUBSCRIPTION';
    case BOOKING = 'BOOKING';
    case OTHER = 'OTHER';
}


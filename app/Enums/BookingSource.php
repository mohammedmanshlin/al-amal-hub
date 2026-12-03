<?php

namespace App\Enums;

enum BookingSource: string
{
    case MANUAL = 'MANUAL';
    case SUBSCRIPTION = 'SUBSCRIPTION';
    case PROGRAM = 'PROGRAM';
}


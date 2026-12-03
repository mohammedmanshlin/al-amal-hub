<?php

namespace App\Enums;

enum SpaceStatus: string
{
    case ACTIVE = 'ACTIVE';
    case MAINTENANCE = 'MAINTENANCE';
    case INACTIVE = 'INACTIVE';
}


<?php

namespace App\Enums;

enum PackageDurationUnit: string
{
    case HOUR = 'HOUR';
    case DAY = 'DAY';
    case WEEK = 'WEEK';
    case MONTH = 'MONTH';
    case ONE_TIME = 'ONE_TIME';
}


<?php

namespace App\Enums;

enum ProgramType: string
{
    case COURSE = 'COURSE';
    case WORKSHOP = 'WORKSHOP';
    case EVENT = 'EVENT';
    case PROGRAM = 'PROGRAM';
}


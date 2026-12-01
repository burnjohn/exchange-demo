<?php

namespace App\Enums;

enum CompanyStatus: string
{
    case Active = 'active';
    case Passive = 'passive';
    case Lost = 'lost';
    case Unactivated = 'unactivated';
}

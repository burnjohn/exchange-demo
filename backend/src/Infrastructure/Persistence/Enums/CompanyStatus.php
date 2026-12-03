<?php

namespace Exchange\Infrastructure\Persistence\Enums;

enum CompanyStatus: string
{
    case Active = 'active';
    case Passive = 'passive';
    case Lost = 'lost';
    case Unactivated = 'unactivated';
}

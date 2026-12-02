<?php

namespace App\Enums;

enum UserRole: string
{
    case AccountManager = 'manager-account';
    case BizdevManager = 'manager-bizdev';
}

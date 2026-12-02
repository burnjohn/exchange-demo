<?php

namespace Exchange\Infrastructure\Persistence\Enums;

enum UserRole: string
{
    case AccountManager = 'manager-account';
    case BizdevManager = 'manager-bizdev';
}

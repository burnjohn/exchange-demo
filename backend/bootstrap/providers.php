<?php

use App\Providers\AppServiceProvider;
use Exchange\Infrastructure\Auth\ApiServiceProvider;
use Exchange\Infrastructure\ClickHouse\ClickHouseServiceProvider;
use Exchange\Infrastructure\Persistence\CompanyServiceProvider;

return [
    AppServiceProvider::class,
    ClickHouseServiceProvider::class,
    ApiServiceProvider::class,
    CompanyServiceProvider::class,
];

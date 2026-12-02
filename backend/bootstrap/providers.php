<?php

use App\Providers\AppServiceProvider;
use Exchange\Infrastructure\Auth\ApiServiceProvider;
use Exchange\Infrastructure\ClickHouse\ClickHouseServiceProvider;

return [
    AppServiceProvider::class,
    ClickHouseServiceProvider::class,
    ApiServiceProvider::class,
];

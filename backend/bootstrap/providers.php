<?php

use App\Providers\AppServiceProvider;
use Exchange\Infrastructure\ClickHouse\ClickHouseServiceProvider;

return [
    AppServiceProvider::class,
    ClickHouseServiceProvider::class,
];

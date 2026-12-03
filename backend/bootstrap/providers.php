<?php

use Exchange\Infrastructure\Auth\ApiServiceProvider;
use Exchange\Infrastructure\ClickHouse\ClickHouseServiceProvider;
use Exchange\Infrastructure\InfrastructureServiceProvider;
use Exchange\Infrastructure\Insights\InsightsServiceProvider;
use Exchange\Infrastructure\Persistence\CompanyServiceProvider;

return [
    InfrastructureServiceProvider::class,
    ClickHouseServiceProvider::class,
    ApiServiceProvider::class,
    CompanyServiceProvider::class,
    InsightsServiceProvider::class,
];

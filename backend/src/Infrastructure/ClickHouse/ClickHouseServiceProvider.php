<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\ClickHouse;

use Exchange\Domain\Reporting\MetricRegistry;
use Illuminate\Support\ServiceProvider;

final class ClickHouseServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(MetricRegistry::class);
        $this->app->singleton(MetricCompiler::class);
        $this->app->singleton(TableSelector::class);
    }

    public function boot(): void
    {
        LegacyMetricBinding::install($this->app->make(MetricCompiler::class), $this->app->make(TableSelector::class));
    }
}

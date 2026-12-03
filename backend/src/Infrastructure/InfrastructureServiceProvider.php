<?php

namespace Exchange\Infrastructure;

use Exchange\Infrastructure\ClickHouse\ClickHouseConnection;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\ServiceProvider;

class InfrastructureServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->loadMigrationsFrom(database_path('mysql'));

        // Factories live in database/seed (namespace Database\Factories), not next to the models.
        Factory::guessFactoryNamesUsing(fn (string $model): string => 'Database\\Factories\\'.class_basename($model).'Factory');
        Factory::guessModelNamesUsing(fn (Factory $factory): string => 'Exchange\\Infrastructure\\Persistence\\Models\\'.preg_replace('/Factory$/', '', class_basename($factory)));

        DB::extend('clickhouse', function (array $config): ClickHouseConnection {
            return new ClickHouseConnection($config);
        });
    }
}

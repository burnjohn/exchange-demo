<?php

namespace App\Providers;

use App\Database\ClickHouseConnection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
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

        DB::extend('clickhouse', function (array $config): ClickHouseConnection {
            return new ClickHouseConnection($config);
        });
    }
}

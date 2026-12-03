<?php

use Pdo\Mysql;

return [

    /*
    |--------------------------------------------------------------------------
    | Default Database Connection Name
    |--------------------------------------------------------------------------
    */

    'default' => env('DB_CONNECTION', 'mysql'),

    /*
    |--------------------------------------------------------------------------
    | Database Connections
    |--------------------------------------------------------------------------
    |
    | "mysql" keeps reference data (companies, endpoints, managers).
    | "clickhouse" keeps statistics, see Modules/Statistic.
    |
    */

    'connections' => [

        'mysql' => [
            'driver' => 'mysql',
            'url' => env('DB_URL'),
            'host' => env('DB_HOST', '127.0.0.1'),
            'port' => env('DB_PORT', '3306'),
            'database' => env('DB_DATABASE', 'workshop'),
            'username' => env('DB_USERNAME', 'workshop'),
            'password' => env('DB_PASSWORD', ''),
            'unix_socket' => env('DB_SOCKET', ''),
            'charset' => env('DB_CHARSET', 'utf8mb4'),
            'collation' => env('DB_COLLATION', 'utf8mb4_unicode_ci'),
            'prefix' => '',
            'prefix_indexes' => true,
            'strict' => true,
            'engine' => null,
            'options' => extension_loaded('pdo_mysql') ? array_filter([
                (PHP_VERSION_ID >= 80500 ? Mysql::ATTR_SSL_CA : PDO::MYSQL_ATTR_SSL_CA) => env('MYSQL_ATTR_SSL_CA'),
            ]) : [],
        ],

        /*
         * The driver is registered in AppServiceProvider (Exchange\Infrastructure\ClickHouse\ClickHouseConnection).
         * "dictionary_source" is how ClickHouse itself reaches MySQL to load dictionaries (sa_ssp, sa_dsp_account, ...),
         * so the host is the docker service name, not the address the PHP application uses.
         */
        'clickhouse' => [
            'driver' => 'clickhouse',
            'host' => env('CLICKHOUSE_HOST', '127.0.0.1'),
            'port' => env('CLICKHOUSE_PORT', '8123'),
            'database' => env('CLICKHOUSE_DATABASE', 'workshop'),
            'username' => env('CLICKHOUSE_USERNAME', 'workshop'),
            'password' => env('CLICKHOUSE_PASSWORD', ''),
            'timeout_connect' => env('CLICKHOUSE_TIMEOUT_CONNECT', 5),
            'timeout_query' => env('CLICKHOUSE_TIMEOUT_QUERY', 120),
            'dictionary_source' => [
                'host' => env('CLICKHOUSE_DICTIONARY_MYSQL_HOST', 'mysql'),
                'port' => env('CLICKHOUSE_DICTIONARY_MYSQL_PORT', 3306),
                'database' => env('DB_DATABASE', 'workshop'),
                'username' => env('DB_USERNAME', 'workshop'),
                'password' => env('DB_PASSWORD', ''),
                'lifetime_min' => env('CLICKHOUSE_DICTIONARY_LIFETIME_MIN', 30),
                'lifetime_max' => env('CLICKHOUSE_DICTIONARY_LIFETIME_MAX', 60),
            ],
        ],

    ],

    /*
    |--------------------------------------------------------------------------
    | Migration Repository Table
    |--------------------------------------------------------------------------
    */

    'migrations' => [
        'table' => 'migrations',
        'update_date_on_publish' => true,
    ],

];

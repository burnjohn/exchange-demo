<?php

namespace Modules\Statistic\Services;

use App\Database\ClickHouseConnection;
use ClickHouseDB\Client;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;

/**
 * Creates the ClickHouse database of the "clickhouse" connection with the dictionaries and statistic tables
 * described in database/clickhouse/*.sql.
 */
class ClickHouseSchemaService
{
    /**
     * Tables with statistics. Materialized views are filled automatically on insert into "platform_statistics".
     *
     * @var array<int, string>
     */
    public const array STATISTIC_TABLES = [
        'platform_statistics',
        'endpoints_hourly_statistics',
        'monthly_platform_statistics',
        'yearly_platform_statistics',
        'platform_statistics_profit_history',
    ];

    public function install(bool $fresh = false): void
    {
        $database = $this->getDatabase();
        $client = $this->getClient();

        $client->database('default');
        if ($fresh) {
            $client->write("DROP DATABASE IF EXISTS `{$database}` SYNC");
        }
        $client->write("CREATE DATABASE IF NOT EXISTS `{$database}`");
        $client->database($database);

        foreach ($this->getStatements() as $statement) {
            $client->write($statement);
        }
    }

    /**
     * Dictionaries are cached by ClickHouse for LIFETIME seconds, reload them after the MySQL data was changed.
     */
    public function reloadDictionaries(): void
    {
        $this->getClient()->write('SYSTEM RELOAD DICTIONARIES');
    }

    public function truncateStatistics(): void
    {
        foreach (self::STATISTIC_TABLES as $table) {
            $this->getClient()->write("TRUNCATE TABLE IF EXISTS {$table}");
        }
    }

    /**
     * @return array<int, string>
     */
    public function getStatements(): array
    {
        $replacements = $this->getPlaceholders();
        $statements = [];

        foreach (File::glob(database_path('clickhouse/*.sql')) as $file) {
            $sql = strtr(File::get($file), $replacements);
            $sql = preg_replace('/^\s*--.*$/m', '', $sql);

            foreach (explode(';', $sql) as $statement) {
                if (trim($statement) !== '') {
                    $statements[] = trim($statement);
                }
            }
        }

        return $statements;
    }

    /**
     * @return array<string, string>
     */
    private function getPlaceholders(): array
    {
        $source = config('database.connections.clickhouse.dictionary_source');

        return [
            '{{host}}' => (string) $source['host'],
            '{{port}}' => (string) $source['port'],
            '{{user}}' => (string) $source['username'],
            '{{password}}' => (string) $source['password'],
            '{{database}}' => (string) $source['database'],
            '{{lifetime_min}}' => (string) $source['lifetime_min'],
            '{{lifetime_max}}' => (string) $source['lifetime_max'],
        ];
    }

    private function getDatabase(): string
    {
        return (string) config('database.connections.clickhouse.database');
    }

    private function getClient(): Client
    {
        /** @var ClickHouseConnection $connection */
        $connection = DB::connection('clickhouse');

        return $connection->getClient();
    }
}

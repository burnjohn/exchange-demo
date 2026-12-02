<?php

namespace Exchange\Infrastructure\Console;

use Exchange\Infrastructure\ClickHouse\ClickHouseSchemaService;
use Illuminate\Console\Command;

class ClickHouseInstallCommand extends Command
{
    /**
     * @var string
     */
    protected $signature = 'clickhouse:install
                            {--fresh : Drop the ClickHouse database before creating it}';

    /**
     * @var string
     */
    protected $description = 'Create the ClickHouse database, dictionaries and statistic tables';

    public function handle(ClickHouseSchemaService $schemaService): int
    {
        $schemaService->install((bool) $this->option('fresh'));

        $this->components->info(sprintf(
            'ClickHouse database [%s] is ready.',
            config('database.connections.clickhouse.database'),
        ));

        return self::SUCCESS;
    }
}

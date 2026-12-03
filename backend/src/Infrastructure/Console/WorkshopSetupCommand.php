<?php

namespace Exchange\Infrastructure\Console;

use Exchange\Infrastructure\Persistence\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Schema;

class WorkshopSetupCommand extends Command
{
    /**
     * @var string
     */
    protected $signature = 'workshop:setup
                            {--fresh : Recreate MySQL and ClickHouse databases and seed them again}
                            {--slices=6 : Statistics rows per trading pair and day in the demo data (1 = the golden seed)}';

    /**
     * @var string
     */
    protected $description = 'Prepare MySQL and ClickHouse: migrations, dictionaries, statistic tables and demo data';

    public function handle(): int
    {
        $fresh = (bool) $this->option('fresh');

        $this->call($fresh ? 'migrate:fresh' : 'migrate', ['--force' => true]);
        $this->call('clickhouse:install', ['--fresh' => $fresh]);

        if ($fresh || ! $this->isSeeded()) {
            // The golden tests seed with one slice a day; the demo gets denser data for the hourly and device views.
            config(['workshop.statistics_slices_per_day' => (int) $this->option('slices')]);
            $this->call('db:seed', ['--force' => true]);
        } else {
            $this->components->info('Demo data already exists, run with --fresh to reseed.');
        }

        return self::SUCCESS;
    }

    private function isSeeded(): bool
    {
        return Schema::hasTable('users') && User::query()->exists();
    }
}

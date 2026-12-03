<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     *
     * MySQL reference data must exist before the statistics: ClickHouse resolves companies and managers
     * through dictionaries that read MySQL, the "profit history" view even does it at insert time.
     */
    public function run(): void
    {
        $this->call([
            ReferenceDataSeeder::class,
            StatisticsSeeder::class,
            CompanySeeder::class,
        ]);
    }
}

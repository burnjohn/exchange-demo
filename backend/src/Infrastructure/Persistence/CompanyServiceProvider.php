<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\Persistence;

use Exchange\Domain\Company\CompanyRepository;
use Illuminate\Support\ServiceProvider;

/** Binds the company port to its MySQL adapter. */
final class CompanyServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(CompanyRepository::class, CompanyDatabaseRepository::class);
    }
}

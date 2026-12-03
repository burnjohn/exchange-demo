<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\Auth;

use Exchange\Application\Access\DescribeActor;
use Exchange\Application\Reference\ReferenceData;
use Exchange\Application\Reporting\ReportExporter;
use Exchange\Domain\Access\AccessPolicy;
use Exchange\Domain\Access\ActorResolver;
use Exchange\Domain\Access\CompanyDirectory;
use Exchange\Domain\Company\CompanyRepository;
use Exchange\Domain\Reporting\ReportCatalog;
use Exchange\Domain\Reporting\StatisticsStore;
use Exchange\Infrastructure\ClickHouse\ClickHouseStatisticsStore;
use Exchange\Infrastructure\Export\SpreadsheetReportExporter;
use Exchange\Infrastructure\Persistence\ReferenceCompanyDirectory;
use Exchange\Infrastructure\Persistence\ReferenceDataRepository;
use Illuminate\Support\ServiceProvider;

/** Binds the ports of the /api/v1 use cases to their adapters. */
final class ApiServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(ReportCatalog::class);
        $this->app->singleton(AccessPolicy::class);
        $this->app->bind(StatisticsStore::class, ClickHouseStatisticsStore::class);
        $this->app->bind(ReportExporter::class, SpreadsheetReportExporter::class);
        $this->app->bind(CompanyDirectory::class, ReferenceCompanyDirectory::class);
        $this->app->bind(ReferenceData::class, ReferenceDataRepository::class);
        $this->app->bind(
            ActorResolver::class,
            fn ($app): PersonaSwitcherResolver => new PersonaSwitcherResolver(
                $app->make(CompanyDirectory::class),
                (bool) config('exchange.persona_switcher'),
                $app->make(CompanyRepository::class),
            ),
        );
        $this->app->bind(
            DescribeActor::class,
            fn ($app): DescribeActor => new DescribeActor(
                $app->make(ReportCatalog::class),
                $app->make(AccessPolicy::class),
                (bool) config('exchange.persona_switcher'),
            ),
        );
    }
}

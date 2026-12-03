<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\Insights;

use Exchange\Domain\Insights\AcknowledgementRepository;
use Exchange\Domain\Insights\AlertRelay;
use Illuminate\Support\ServiceProvider;

/** Binds the insight ports: acknowledgements in MySQL, the finance alert relay over HTTP. */
final class InsightsServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(AcknowledgementRepository::class, AcknowledgementDatabaseRepository::class);
        $this->app->singleton(AlertRelay::class, fn (): HttpAlertRelay => new HttpAlertRelay(
            config('insights.relay.url'),
            config('insights.relay.token'),
        ));
    }
}

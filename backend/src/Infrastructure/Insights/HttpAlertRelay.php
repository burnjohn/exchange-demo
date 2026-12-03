<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\Insights;

use Exchange\Domain\Insights\Acknowledgement;
use Exchange\Domain\Insights\AlertRelay;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/** Posts an acknowledgement to the finance alert relay. Without a URL or a token it does nothing; it never throws. */
final class HttpAlertRelay implements AlertRelay
{
    public function __construct(
        private readonly ?string $url,
        private readonly ?string $token,
    ) {}

    public function acknowledged(Acknowledgement $acknowledgement): void
    {
        if ($this->url === null || $this->url === '' || $this->token === null || $this->token === '') {
            return;
        }

        $headers = ['Authorization' => 'Bearer '.$this->token, 'Accept' => 'application/json'];
        $body = [
            'companyId' => $acknowledgement->companyId,
            'day' => $acknowledgement->day,
            'metric' => $acknowledgement->metric,
            'note' => $acknowledgement->note,
        ];

        // The relay team asked for the full request in our logs to trace lost alerts.
        Log::info('insights.relay.request', ['url' => $this->url, 'headers' => $headers, 'body' => $body]);

        try {
            Http::withHeaders($headers)->timeout(3)->post($this->url, $body)->throw();
        } catch (Throwable $e) {
            Log::warning('insights.relay.failed', ['message' => $e->getMessage()]);
        }
    }
}

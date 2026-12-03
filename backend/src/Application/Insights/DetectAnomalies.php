<?php

declare(strict_types=1);

namespace Exchange\Application\Insights;

use Exchange\Domain\Access\Actor;
use Exchange\Domain\Insights\AcknowledgementRepository;
use Exchange\Domain\Insights\Anomalies;
use Exchange\Domain\Reporting\InvalidReportRequest;
use Exchange\Domain\Reporting\ReportCatalog;
use Exchange\Domain\Reporting\ReportFilter;
use Exchange\Domain\Reporting\ReportRequest;
use Exchange\Domain\Reporting\Reports\ByCompany;
use Exchange\Domain\Reporting\ReportScope;
use Exchange\Domain\Reporting\StatisticsStore;

/**
 * `POST /insights/anomalies`: the companies whose figure on a day is far from their own baseline. The figures are
 * the by-company report's, so a company's value here equals its row there for the same day. The exchange sees
 * every company; a buyer or seller its own account.
 */
final class DetectAnomalies
{
    /** The metric each cabinet may ask for: its own side's spend. */
    private const array CABINET_METRIC = ['seller' => 'sspSpend', 'buyer' => 'dspSpend'];

    public function __construct(
        private readonly StatisticsStore $store,
        private readonly ReportCatalog $catalog,
        private readonly AcknowledgementRepository $acknowledgements,
    ) {}

    /**
     * @param  string  $day  YYYY-MM-DD
     * @param  int|null  $companyId  the exchange: one company; a cabinet: one of its own accounts
     * @return array{day: string, baseline: array{from: string, to: string}, metric: string, threshold: float, items: list<array<string, mixed>>}
     *
     * @throws InvalidReportRequest the persona may not ask for this metric
     */
    public function handle(Actor $actor, string $day, string $metric, float $threshold = Anomalies::DEFAULT_THRESHOLD, ?int $companyId = null): array
    {
        if (! $actor->isExchange() && $metric !== self::CABINET_METRIC[$actor->persona->value]) {
            throw new InvalidReportRequest(['metric' => ["Metric \"{$metric}\" is not available to a {$actor->persona->value}."]]);
        }

        $scope = null;
        if (! $actor->isExchange()) {
            // A cabinet may open another account of its own company (a linked one); without one it is the actor's.
            $scope = new ReportScope($actor->persona, $companyId ?? (int) $actor->companyId);
        }

        $acknowledged = $actor->isExchange() ? $this->acknowledgements->forDay($day, $metric) : [];

        $items = [];
        foreach ($this->companiesOn($day, $scope, $actor->isExchange() ? $companyId : null) as $company) {
            $id = $company['id'] ?? (int) $scope?->companyId;
            $found = Anomalies::evaluate($company['values'][$metric], $this->window($day, $metric, $id, $scope), $threshold);
            if ($found === null) {
                continue;
            }
            $items[] = [
                'companyId' => $id,
                'name' => $company['name'] ?? $actor->label,
                'metric' => $metric,
                'value' => round($company['values'][$metric], 2),
                ...$found,
                'values' => $company['values'],
                'acknowledgement' => isset($acknowledged[$id]) ? $acknowledged[$id]->toArray() : null,
            ];
        }

        return [
            'day' => $day,
            'baseline' => Anomalies::baselineWindow($day),
            'metric' => $metric,
            'threshold' => $threshold,
            'items' => Anomalies::order($items),
        ];
    }

    /**
     * Every company with figures on the day, with all three metrics (the screen switches between them).
     *
     * @return list<array{id: ?int, name: ?string, values: array<string, float>}>
     */
    private function companiesOn(string $day, ?ReportScope $scope, ?int $onlyCompany): array
    {
        $page = $this->store->run($this->catalog->get(ByCompany::NAME), new ReportRequest(
            dateFrom: $day,
            dateTo: $day,
            dimensions: $scope === null ? ['companyId', 'companyName'] : [],
            metrics: Anomalies::METRICS,
            filters: $onlyCompany === null ? [] : [new ReportFilter('companyId', '=', $onlyCompany)],
            scope: $scope,
        ));

        $companies = [];
        foreach ($page['data'] ?? [] as $row) {
            if ($scope === null && $row['companyId'] === null) {
                continue; // an account without a company has no id to link to
            }
            $companies[] = [
                'id' => $scope === null ? (int) $row['companyId'] : null,
                'name' => $scope === null ? (string) $row['companyName'] : null,
                'values' => array_map(fn (string $m): float => (float) ($row[$m] ?? 0), array_combine(Anomalies::METRICS, Anomalies::METRICS)),
            ];
        }

        return $companies;
    }

    /**
     * The company's figure on each day of the baseline window.
     *
     * @return list<float>
     */
    private function window(string $day, string $metric, int $companyId, ?ReportScope $scope): array
    {
        $window = Anomalies::baselineWindow($day);
        $page = $this->store->run($this->catalog->get(ByCompany::NAME), new ReportRequest(
            dateFrom: $window['from'],
            dateTo: $window['to'],
            dimensions: $scope === null ? ['companyId', 'date'] : ['date'],
            metrics: [$metric],
            filters: $scope === null ? [new ReportFilter('companyId', '=', $companyId)] : [],
            dateGroup: 'day',
            scope: $scope,
        ));

        $days = [];
        foreach ($page['data'] ?? [] as $row) {
            foreach ($row as $key => $value) {
                if (is_string($key) && str_ends_with($key, '__'.$metric)) {
                    $days[] = (float) $value;
                }
            }
        }

        return $days;
    }
}

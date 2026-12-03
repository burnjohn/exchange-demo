<?php

declare(strict_types=1);

namespace Exchange\Application\Reporting;

use Closure;
use DateTimeImmutable;
use Exchange\Domain\Access\AccessPolicy;
use Exchange\Domain\Access\Actor;
use Exchange\Domain\Access\Persona;
use Exchange\Domain\Company\CompanyRepository;
use Exchange\Domain\Reporting\InvalidReportRequest;
use Exchange\Domain\Reporting\PeriodColumns;
use Exchange\Domain\Reporting\PreviousPeriod;
use Exchange\Domain\Reporting\ReportCatalog;
use Exchange\Domain\Reporting\ReportFilter;
use Exchange\Domain\Reporting\ReportRequest;
use Exchange\Domain\Reporting\Reports\ByCompany;
use Exchange\Domain\Reporting\Reports\TrafficStatistics;
use Exchange\Domain\Reporting\StatisticsStore;
use Exchange\Domain\Reporting\Traffic;

/**
 * `POST /reports/traffic`: the numbers behind the four traffic charts of one side, for a period and the previous
 * period of the same length. Sums and counts only; the client builds rates, shares and sentences.
 *
 * The scope comes from the actor: the exchange may pick a company's side or a manager, a buyer or seller always
 * gets its own side, a company on both sides the side it asks for (seller by default). Everything else a buyer or
 * seller sends is refused (422). Every query goes through the access policy and the statistics store, so the
 * formulas stay in the registry. The concentration card is the exchange's: it is exchange-wide whatever company or
 * manager was picked, and it is not built for anyone else.
 */
final class RunTraffic
{
    public const string MONEY = 'money';

    public const string IMPRESSIONS = 'impressions';

    /** @var Closure(): DateTimeImmutable */
    private readonly Closure $today;

    /**
     * @param  (Closure(): DateTimeImmutable)|null  $today  the day "now" is (UTC); the clock of the app by default
     */
    public function __construct(
        private readonly StatisticsStore $store,
        private readonly ReportCatalog $catalog,
        private readonly AccessPolicy $policy,
        private readonly CompanyRepository $companies,
        ?Closure $today = null,
    ) {
        $this->today = $today ?? static fn (): DateTimeImmutable => new DateTimeImmutable('today', new \DateTimeZone('UTC'));
    }

    /**
     * @param  string  $from  YYYY-MM-DD
     * @param  string  $to  YYYY-MM-DD
     * @param  string  $measure  `money` or `impressions`
     * @param  string|null  $side  `buyer` or `seller`
     * @return array<string, mixed>
     *
     * @throws InvalidReportRequest a parameter the actor may not send
     */
    public function handle(Actor $actor, string $from, string $to, string $measure, ?int $companyId = null, ?string $side = null, ?int $managerId = null): array
    {
        $scope = $this->scopeOf($actor, $companyId, $side, $managerId);
        $today = ($this->today)()->setTime(0, 0);

        $partial = null;
        $until = $to;
        if ($from <= $today->format('Y-m-d') && $today->format('Y-m-d') <= $to) {
            $until = $today->format('Y-m-d');
            $partial = ['from' => $from, 'to' => $until, 'days' => (int) (new DateTimeImmutable($from))->diff($today)->days + 1];
        }
        $previous = PreviousPeriod::of($from, $until);

        $steps = Traffic::stepsOf($scope['side']);
        $money = Traffic::moneyMetric($scope['actor']->persona);
        $measureMetric = $measure === self::MONEY ? $money : 'impressions';

        $now = $this->funnel($scope, [...$steps, $measureMetric], $from, $until);
        $before = $this->funnel($scope, [...$steps, $measureMetric], $previous['from'], $previous['to']);
        $heatmap = $this->query($scope, ['weekday', 'hour'], [$measureMetric], $from, $until);

        $funnel = [];
        foreach ($steps as $step) {
            $funnel[] = ['step' => $step, 'count' => (int) ($now[$step] ?? 0), 'previous' => (int) ($before[$step] ?? 0)];
        }

        $countries = Traffic::fold($this->withPrevious($scope, 'country', $measureMetric, $from, $until, $previous));
        $devices = Traffic::fold($this->withPrevious($scope, 'deviceType', $measureMetric, $from, $until, $previous), PHP_INT_MAX);

        $response = [
            'side' => $scope['side'],
            'period' => ['from' => $from, 'to' => $to],
            'previousPeriod' => [...$previous, 'hasData' => array_sum(array_map(fn (string $s): int => (int) ($before[$s] ?? 0), $steps)) > 0],
            'partial' => $partial,
            'funnel' => $funnel,
            'heatmap' => ['values' => $this->grid($heatmap, $measureMetric), 'daysPerWeekday' => Traffic::daysPerWeekday($from, $until)],
            'countries' => array_map(fn (array $row): array => $this->amounts((string) $row['code'], $row, $measure), $countries['list']),
            'other' => $countries['other'] === null ? null : ['count' => $countries['other']['count'], 'value' => $this->amount($countries['other']['value'], $measure), 'previous' => $this->amount($countries['other']['previous'], $measure)],
            'devices' => array_map(fn (array $row): array => $this->amounts((int) $row['code'], $row, $measure), $devices['list']),
            'total' => $this->amount($now[$measureMetric] ?? 0, $measure),
            'previousTotal' => $this->amount($before[$measureMetric] ?? 0, $measure),
        ];

        if ($actor->isExchange()) {
            $response['concentration'] = $this->concentration($to, $today);
        }

        return $response;
    }

    // Who and which side ----------------------------------------------------------------------------------------

    /**
     * @return array{actor: Actor, side: string, filters: list<ReportFilter>}
     *
     * @throws InvalidReportRequest
     */
    private function scopeOf(Actor $actor, ?int $companyId, ?string $side, ?int $managerId): array
    {
        if ($actor->isExchange()) {
            return $this->exchangeScope($actor, $companyId, $side, $managerId);
        }

        $errors = [];
        foreach (['companyId' => $companyId, 'managerId' => $managerId] as $field => $value) {
            if ($value !== null) {
                $errors[$field][] = "The field \"{$field}\" is not available to a {$actor->persona->value}.";
            }
        }
        if ($side !== null && ! $actor->tradesOnBothSides()) {
            $errors['side'][] = "The field \"side\" is not available to a {$actor->persona->value} that trades on one side only.";
        }
        if ($errors !== []) {
            throw new InvalidReportRequest($errors);
        }

        // A company on both sides reads one side at a time: the one it asks for, "seller" by default.
        $own = $actor->tradesOnBothSides() ? ($side ?? Persona::Seller->value) : $actor->persona->value;
        $effective = $this->actorOnSide($actor, Persona::from($own));
        if ($effective === null) {
            throw new InvalidReportRequest(['side' => ["Your company has no {$own} side."]]);
        }

        return ['actor' => $effective, 'side' => $own, 'filters' => []];
    }

    /**
     * @return array{actor: Actor, side: string, filters: list<ReportFilter>}
     *
     * @throws InvalidReportRequest
     */
    private function exchangeScope(Actor $actor, ?int $companyId, ?string $side, ?int $managerId): array
    {
        if (($companyId === null) !== ($side === null)) {
            throw new InvalidReportRequest([$companyId === null ? 'companyId' : 'side' => ['"companyId" and "side" go together.']]);
        }

        $filters = $managerId === null ? [] : [new ReportFilter('accountManagerId', '=', $managerId)];
        if ($companyId === null || $side === null) {
            return ['actor' => $actor, 'side' => Traffic::SIDE_EXCHANGE, 'filters' => $filters];
        }

        foreach ($this->companies->companies() as $company) {
            if ($company->id !== $companyId) {
                continue;
            }
            $account = $side === Traffic::SIDE_SELLER ? $company->supply : $company->demand;
            if ($account === null) {
                throw new InvalidReportRequest(['side' => ["The company has no {$side} side."]]);
            }

            return [
                'actor' => $actor,
                'side' => $side,
                'filters' => [...$filters, new ReportFilter($side === Traffic::SIDE_SELLER ? 'sspCompanyId' : 'dspCompanyId', '=', $account->id)],
            ];
        }

        throw new InvalidReportRequest(['companyId' => ['There is no such company.']]);
    }

    /**
     * The same company as a buyer or as a seller: the actor itself on its own side, a twin with the account of the
     * other side otherwise. Null when the company has no account on that side.
     */
    private function actorOnSide(Actor $actor, Persona $side): ?Actor
    {
        if ($actor->persona === $side) {
            return $actor;
        }

        $accountId = (int) $actor->companyId;
        $own = $actor->persona === Persona::Buyer ? $this->companies->demandAccount($accountId) : $this->companies->supplyAccount($accountId);
        foreach ($own?->companyId === null ? [] : $this->companies->companies() as $company) {
            if ($company->id !== $own->companyId) {
                continue;
            }
            $other = $side === Persona::Seller ? $company->supply : $company->demand;
            if ($other === null) {
                return null;
            }

            return $side === Persona::Seller
                ? Actor::seller($other->id, $actor->label, $actor->sides)
                : Actor::buyer($other->id, $actor->label, $actor->sides);
        }

        return null;
    }

    // Statistics ------------------------------------------------------------------------------------------------

    /**
     * @param  array{actor: Actor, side: string, filters: list<ReportFilter>}  $scope
     * @param  list<string>  $dimensions
     * @param  list<string>  $metrics
     * @return list<array<string, mixed>>
     */
    private function query(array $scope, array $dimensions, array $metrics, string $from, string $to): array
    {
        $definition = TrafficStatistics::definition();
        $request = new ReportRequest(dateFrom: $from, dateTo: $to, dimensions: $dimensions, metrics: $metrics, filters: $scope['filters']);

        $errors = $definition->violations($request);
        if ($errors !== []) {
            throw new InvalidReportRequest($errors);
        }
        $scoped = $this->policy->authorize($scope['actor'], $definition, $request);
        $page = $this->policy->strip($scope['actor'], $scoped, $this->store->run($definition, $scoped));

        return array_values($page['data'] ?? []);
    }

    /**
     * The sums of the period as one row; zeros when the side had no rows.
     *
     * @param  array{actor: Actor, side: string, filters: list<ReportFilter>}  $scope
     * @param  list<string>  $metrics
     * @return array<string, float>
     */
    private function funnel(array $scope, array $metrics, string $from, string $to): array
    {
        $metrics = array_values(array_unique($metrics));
        $row = $this->query($scope, [], $metrics, $from, $to)[0] ?? [];

        $sums = [];
        foreach ($metrics as $metric) {
            $sums[$metric] = is_numeric($row[$metric] ?? null) ? (float) $row[$metric] : 0.0;
        }

        return $sums;
    }

    /**
     * The measure by one dimension for the period and the previous period, by code.
     *
     * @param  array{actor: Actor, side: string, filters: list<ReportFilter>}  $scope
     * @param  array{from: string, to: string}  $previous
     * @return array<int|string, array{value: float, previous: float}>
     */
    private function withPrevious(array $scope, string $dimension, string $metric, string $from, string $to, array $previous): array
    {
        $rows = [];
        foreach ($this->query($scope, [$dimension], [$metric], $from, $to) as $row) {
            $rows[$this->code($dimension, $row[$dimension])] = ['value' => (float) $row[$metric], 'previous' => 0.0];
        }
        foreach ($this->query($scope, [$dimension], [$metric], $previous['from'], $previous['to']) as $row) {
            $code = $this->code($dimension, $row[$dimension]);
            $rows[$code] = ['value' => $rows[$code]['value'] ?? 0.0, 'previous' => (float) $row[$metric]];
        }

        return $rows;
    }

    private function code(string $dimension, mixed $value): int|string
    {
        return $dimension === 'deviceType' ? (int) $value : (string) $value;
    }

    /**
     * The 7 × 24 grid, Monday first, of the sums of the measure; a weekday and hour without traffic is 0.
     *
     * @param  list<array<string, mixed>>  $rows
     * @return list<list<float|int>>
     */
    private function grid(array $rows, string $metric): array
    {
        $grid = array_fill(0, 7, array_fill(0, 24, 0.0));
        foreach ($rows as $row) {
            $day = (int) $row['weekday'] - 1;
            $hour = (int) $row['hour'];
            if (isset($grid[$day][$hour])) {
                $grid[$day][$hour] += (float) $row[$metric];
            }
        }

        return array_map(fn (array $day): array => array_map(fn (float $v): float|int => $this->amount($v, $metric === 'impressions' ? self::IMPRESSIONS : self::MONEY), $day), $grid);
    }

    /** Money to cents, a count as an integer. */
    private function amount(float|int $value, string $measure): float|int
    {
        return $measure === self::IMPRESSIONS ? (int) round($value) : round((float) $value, 2);
    }

    /**
     * @param  array{value: float|int, previous: float|int}  $row
     * @return array{code: int|string, value: float|int, previous: float|int}
     */
    private function amounts(int|string $code, array $row, string $measure): array
    {
        return ['code' => $code, 'value' => $this->amount($row['value'], $measure), 'previous' => $this->amount($row['previous'], $measure)];
    }

    // Margin and concentration: the exchange's, whole exchange -----------------------------------------------------------

    /**
     * 12 months ending with the period's last month: the registry `margin` of the by-company report (so it equals the
     * by-company figure of the month), and the share of the five largest buyers and sellers, by company id.
     *
     * @return array{months: list<array<string, mixed>>, top5BuyersMonth: string, top5Buyers: list<array{companyId: int, name: string}>}
     */
    private function concentration(string $to, DateTimeImmutable $today): array
    {
        $last = new DateTimeImmutable(substr($to, 0, 7).'-01');
        $from = $last->modify('-11 months')->format('Y-m-d');
        $until = $last->modify('last day of this month')->format('Y-m-d');
        $months = PeriodColumns::between($from, $until, 'month');
        $byCompany = $this->catalog->get(ByCompany::NAME);

        $margin = $this->store->run($byCompany, new ReportRequest(dateFrom: $from, dateTo: $until, dimensions: ['dateMonth'], metrics: ['margin']))['data'][0] ?? [];
        $companies = $this->store->run($byCompany, new ReportRequest(dateFrom: $from, dateTo: $until, dimensions: ['companyId', 'companyName', 'dateMonth'], metrics: ['dspSpend', 'sspSpend']))['data'] ?? [];

        $named = Traffic::lastFullMonth($to, $today);
        $rows = [];
        foreach ($months as $month) {
            $rows[] = [
                'month' => $month,
                'margin' => is_numeric($margin["{$month}__margin"] ?? null) ? round((float) $margin["{$month}__margin"], 2) : 0.0,
                'top5BuyerShare' => Traffic::topShare($this->amountsOf($companies, $month, 'dspSpend')),
                'top5SellerShare' => Traffic::topShare($this->amountsOf($companies, $month, 'sspSpend')),
            ];
        }

        $largest = [];
        foreach (Traffic::largest($this->amountsOf($companies, $named, 'dspSpend')) as $company) {
            if ($company['id'] !== null) {
                $largest[] = ['companyId' => $company['id'], 'name' => $company['name']];
            }
        }

        return ['months' => $rows, 'top5BuyersMonth' => $named, 'top5Buyers' => $largest];
    }

    /**
     * What each company spent (`dspSpend`) or was paid (`sspSpend`) in a month, from the by-company rows.
     *
     * @param  array<int, array<string, mixed>>  $rows
     * @return list<array{id: ?int, amount: float, name: string}>
     */
    private function amountsOf(array $rows, string $month, string $metric): array
    {
        $amounts = [];
        foreach ($rows as $row) {
            $value = $row["{$month}__{$metric}"] ?? null;
            if (is_numeric($value) && (float) $value > 0) {
                $amounts[] = ['id' => $row['companyId'] === null ? null : (int) $row['companyId'], 'amount' => (float) $value, 'name' => (string) $row['companyName']];
            }
        }

        return $amounts;
    }
}

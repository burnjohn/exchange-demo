<?php

declare(strict_types=1);

namespace Exchange\Domain\Access;

use Exchange\Domain\Reporting\InvalidReportRequest;
use Exchange\Domain\Reporting\MetricRegistry;
use Exchange\Domain\Reporting\MetricVisibility;
use Exchange\Domain\Reporting\ReportDefinition;
use Exchange\Domain\Reporting\ReportRequest;
use Exchange\Domain\Reporting\ReportScope;
use Exchange\Domain\Reporting\UnknownReport;

/**
 * Who sees what. It runs before any query is built: the request that comes out is already limited to the
 * actor's company, and everything the persona may not see has been refused (margin stays inside the exchange).
 */
final class AccessPolicy
{
    /** Filters that name a company: for a buyer or seller the scope decides the company, not the request. */
    private const array COMPANY_IDENTITY_FILTERS = ['dspCompanyName', 'sspCompanyName', 'dspCompanyId', 'sspCompanyId'];

    public function __construct(private readonly MetricRegistry $metrics) {}

    /**
     * @throws UnknownReport the persona has no such report
     * @throws InvalidReportRequest the request names something the persona may not see
     */
    public function authorize(Actor $actor, ReportDefinition $report, ReportRequest $request): ReportRequest
    {
        if (! $report->allowsPersona($actor->persona)) {
            throw UnknownReport::named($report->name);
        }
        if ($actor->isExchange()) {
            return $request->withScope(null);
        }

        $errors = [];
        foreach ($request->dimensions as $i => $name) {
            if (! $this->mayUse($actor, $report->dimensions[$name] ?? MetricVisibility::ExchangeOnly)) {
                $errors["dimensions.$i"][] = "Dimension \"{$name}\" is not available to a {$actor->persona->value}.";
            }
        }
        foreach ($request->metrics as $i => $name) {
            $visibility = $this->metrics->has($name) ? $this->metrics->get($name)->visibility : MetricVisibility::ExchangeOnly;
            if (! $this->mayUse($actor, $visibility)) {
                $errors["metrics.$i"][] = "Metric \"{$name}\" is not available to a {$actor->persona->value}.";
            }
        }
        foreach ($request->filters as $i => $filter) {
            if (! $this->mayUse($actor, $report->filters[$filter->name] ?? MetricVisibility::ExchangeOnly)) {
                $errors["filters.$i.name"][] = "Filter \"{$filter->name}\" is not available to a {$actor->persona->value}.";
            }
        }
        if ($errors !== []) {
            throw new InvalidReportRequest($errors);
        }

        $filters = array_values(array_filter(
            $request->filters,
            fn ($filter): bool => ! in_array($filter->name, self::COMPANY_IDENTITY_FILTERS, true),
        ));

        return new ReportRequest(
            $request->dateFrom, $request->dateTo, $request->dimensions, $request->metrics, $filters,
            $request->dateFromComparison, $request->dateToComparison, $request->comparison, $request->dateGroup,
            $request->orderField, $request->orderDirection, $request->page, $request->perPage, $request->cacheMinutes,
            new ReportScope($actor->persona, (int) $actor->companyId),
        );
    }

    /**
     * Drops from a page body everything the request did not ask for. The store may compute more than was
     * requested (the weighted totals need profit); for a buyer or seller none of it leaves the server.
     *
     * @param  array<string, mixed>  $page
     * @return array<string, mixed>
     */
    public function strip(Actor $actor, ReportRequest $request, array $page): array
    {
        if ($actor->isExchange()) {
            return $page;
        }

        $allowed = [...$request->dimensions, ...$request->metrics];
        $page['data'] = array_map(
            fn (array $row): array => array_filter(
                $row,
                fn (string|int $key): bool => in_array(ReportDefinition::baseName((string) $key), $allowed, true),
                ARRAY_FILTER_USE_KEY,
            ),
            $page['data'] ?? [],
        );

        return $page;
    }

    /**
     * Report names, plus feature flags, that the UI may offer to this actor.
     *
     * @param  list<string>  $reports
     * @return list<string>
     */
    public function capabilities(Actor $actor, array $reports): array
    {
        return [...$reports, ...($actor->isExchange() ? ['company-changes'] : []), 'export', ...($actor->isExchange() ? ['company-links'] : [])];
    }

    private function mayUse(Actor $actor, MetricVisibility $visibility): bool
    {
        return match ($visibility) {
            MetricVisibility::Everyone => true,
            MetricVisibility::BuyerSide => $actor->persona === Persona::Buyer,
            MetricVisibility::SellerSide => $actor->persona === Persona::Seller,
            MetricVisibility::ExchangeOrBothSides => $actor->tradesOnBothSides(),
            MetricVisibility::ExchangeOnly => false,
        };
    }
}

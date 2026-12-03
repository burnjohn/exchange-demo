<?php

namespace Exchange\Infrastructure\ClickHouse\Query;

use Carbon\Carbon;
use Illuminate\Support\Collection;

class StatisticsQuery extends AbstractDTO
{
    /**
     * @var Collection<int, QueryFilter>
     */
    private Collection $filters;

    /**
     * @var array<int|string, mixed>
     */
    private array $options = [];

    /**
     * @var array<int, string>
     */
    private array $relations = [];

    /**
     * @var array<int, string>
     */
    private array $columns;

    private ?Carbon $dateFrom = null;

    private ?Carbon $dateTo = null;

    private ?Carbon $dateFromComparison = null;

    private ?Carbon $dateToComparison = null;

    private ?int $timezone = null;

    private ?int $addHour = null;

    private ?string $dateGroup = null;

    private bool $comparison = false;

    private ?string $orderField = null;

    private ?string $orderDirection = null;

    private int $page = 1;

    private int $perPage = 300_000;

    private int $maxMinutesToWait = 2;

    private string $downloadFileFormat = 'Csv';

    private ?int $cacheMinutes = null;

    private ?bool $withoutGlobalFilters = false;

    public function __construct()
    {
        $this->filters = new Collection;
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            'dateFrom' => $this->dateFrom ? $this->dateFrom->format('Y-m-d') : '',
            'dateTo' => $this->dateTo ? $this->dateTo->format('Y-m-d') : '',
            'dateFromComparison' => $this->dateFromComparison ? $this->dateFromComparison->format('Y-m-d') : '',
            'dateToComparison' => $this->dateToComparison ? $this->dateToComparison->format('Y-m-d') : '',
            'comparison' => $this->comparison,
            'orderField' => $this->orderField,
            'orderDirection' => $this->orderDirection,
            'columns' => $this->columns,
            'filters' => $this->filters->map(fn (QueryFilter $filter) => $filter->toArray())->toArray(),
        ];
    }

    public function getCacheKey(): string
    {
        return hash('md5', json_encode($this->toArray(), JSON_THROW_ON_ERROR));
    }

    public function getCacheMinutes(): ?int
    {
        return $this->cacheMinutes;
    }

    public function setCacheMinutes(?int $cacheMinutes): StatisticsQuery
    {
        $this->cacheMinutes = $cacheMinutes;

        return $this;
    }

    public function getWithoutGlobalFilters(): ?bool
    {
        return $this->withoutGlobalFilters;
    }

    public function setWithoutGlobalFilters(?bool $withoutGlobalFilters): StatisticsQuery
    {
        $this->withoutGlobalFilters = $withoutGlobalFilters;

        return $this;
    }

    public function getDateGroup(): ?string
    {
        return $this->dateGroup;
    }

    public function setDateGroup(?string $dateGroup): StatisticsQuery
    {
        $this->dateGroup = $dateGroup;

        return $this;
    }

    public function getTimezone(): ?int
    {
        return $this->timezone;
    }

    public function setTimezone(?int $timezone): StatisticsQuery
    {
        $this->timezone = $timezone;

        return $this;
    }

    public function getAddHour(): ?int
    {
        return $this->addHour;
    }

    public function setAddHour(?int $addHour): StatisticsQuery
    {
        $this->addHour = $addHour;

        return $this;
    }

    public function getDateFrom(): ?Carbon
    {
        return $this->dateFrom;
    }

    public function setDateFrom(?string $dateFrom): StatisticsQuery
    {
        $this->dateFrom = Carbon::parse($dateFrom);

        return $this;
    }

    public function getDateTo(): ?Carbon
    {
        return $this->dateTo;
    }

    public function setDateTo(?string $dateTo): StatisticsQuery
    {
        $this->dateTo = Carbon::parse($dateTo);

        return $this;
    }

    public function getDateFromComparison(): ?Carbon
    {
        return $this->dateFromComparison;
    }

    public function setDateFromComparison(?string $dateFromComparison): StatisticsQuery
    {
        $this->dateFromComparison = Carbon::parse($dateFromComparison);

        return $this;
    }

    public function getDateToComparison(): ?Carbon
    {
        return $this->dateToComparison;
    }

    public function setDateToComparison(?string $dateToComparison): StatisticsQuery
    {
        $this->dateToComparison = Carbon::parse($dateToComparison);

        return $this;
    }

    public function addFilter(string $field, string $operator, mixed $value): StatisticsQuery
    {
        $filter = new QueryFilter($field, $operator, $value);
        $this->filters->push($filter);

        return $this;
    }

    public function deleteFilter(string $field): StatisticsQuery
    {
        $this->filters = $this->filters->filter(fn (QueryFilter $filter) => $filter->getField() !== $field);

        return $this;
    }

    public function updateOrCreateFilter(string $field, string $operator, mixed $value): StatisticsQuery
    {
        $filter = $this->getFilter($field);
        if (! $filter) {
            $this->addFilter($field, $operator, $value);

            return $this;
        }

        $filter = $this->getFilter($field);
        $filter->setField($field);
        $filter->setOperator($operator);
        $filter->setValue($value);

        return $this;
    }

    /**
     * @return Collection<int, QueryFilter>
     */
    public function getFilters(): Collection
    {
        return $this->filters;
    }

    public function getFilter(string $field): ?QueryFilter
    {
        return $this->filters
            ->filter(fn (QueryFilter $filter) => $filter->getField() === $field)
            ->first();
    }

    public function addOption(string $key, mixed $value): StatisticsQuery
    {
        $this->options[$key] = $value;

        return $this;
    }

    /**
     * @return array<int|string, mixed>
     */
    public function geOptions(): array
    {
        return $this->options;
    }

    public function getOption(string $key): mixed
    {
        return $this->options[$key] ?? null;
    }

    /**
     * @return array<int, string>
     */
    public function getRelations(): array
    {
        return $this->relations;
    }

    /**
     * @param  array<int, string>  $relations
     * @return $this
     */
    public function setRelations(array $relations): StatisticsQuery
    {
        $this->relations = $relations;

        return $this;
    }

    /**
     * @return array<int, string>
     */
    public function getColumns(): array
    {
        return $this->columns;
    }

    /**
     * @param  array<int, string>  $columns
     * @return $this
     */
    public function setColumns(array $columns): StatisticsQuery
    {
        $this->columns = $columns;

        return $this;
    }

    public function hasColumn(string $column): bool
    {
        return in_array($column, $this->getColumns());
    }

    public function addColumn(string $column): StatisticsQuery
    {
        $this->columns[] = $column;

        return $this;
    }

    public function isComparison(): bool
    {
        return $this->comparison;
    }

    public function setComparison(bool $comparison): StatisticsQuery
    {
        $this->comparison = $comparison;

        return $this;
    }

    public function getOrderField(): ?string
    {
        return $this->orderField;
    }

    public function setOrderField(?string $orderField): StatisticsQuery
    {
        $this->orderField = $orderField;

        return $this;
    }

    public function getOrderDirection(): ?string
    {
        return $this->orderDirection ?? 'desc';
    }

    public function setOrderDirection(?string $orderDirection): StatisticsQuery
    {
        $this->orderDirection = $orderDirection;

        return $this;
    }

    public function getPage(): ?int
    {
        return $this->page;
    }

    public function setPage(?int $page): StatisticsQuery
    {
        $this->page = max($page, 1);

        return $this;
    }

    public function getPerPage(): ?int
    {
        return $this->perPage;
    }

    public function setPerPage(?int $perPage): StatisticsQuery
    {
        $this->perPage = $perPage;

        return $this;
    }

    public function getMaxMinutesToWait(): int
    {
        return $this->maxMinutesToWait;
    }

    public function setMaxMinutesToWait(int $maxMinutesToWait): StatisticsQuery
    {
        $this->maxMinutesToWait = $maxMinutesToWait;

        return $this;
    }

    public function getDownloadFileFormat(): ?string
    {
        return $this->downloadFileFormat;
    }

    public function setDownloadFileFormat(?string $downloadFileFormat): StatisticsQuery
    {
        $this->downloadFileFormat = $downloadFileFormat;

        return $this;
    }

    public function __clone(): void
    {
        $this->filters = $this->filters->map(fn (QueryFilter $item) => clone $item);
        $this->dateFrom = $this->dateFrom ? clone $this->dateFrom : $this->dateFrom;
        $this->dateTo = $this->dateTo ? clone $this->dateTo : $this->dateTo;
        $this->dateFromComparison = $this->dateFromComparison ? clone $this->dateFromComparison : $this->dateFromComparison;
        $this->dateToComparison = $this->dateToComparison ? clone $this->dateToComparison : $this->dateToComparison;
    }
}

<?php

namespace Modules\Statistic\DTO;

use App\DTO\AbstractDTO;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Modules\Statistic\Http\Requests\QueryFiltersRequest;

class QueryFiltersDTO extends AbstractDTO
{
    /**
     * @var Collection<int, FilterDTO>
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

    public static function createFromRequest(QueryFiltersRequest $request): QueryFiltersDTO
    {
        $params = $request->validated();
        $dto = new QueryFiltersDTO;
        $dto->dateFrom = Carbon::parse($params['dateFrom'] ?? null);
        $dto->dateTo = Carbon::parse($params['dateTo'] ?? null);
        $dto->dateFromComparison = Carbon::parse($params['dateFromComparison'] ?? null);
        $dto->dateToComparison = Carbon::parse($params['dateToComparison'] ?? null);
        $dto->perPage = $params['perPage'] ?? 100;
        $dto->page = $params['page'] ?? 1;
        $dto->columns = $params['columns'];
        $dto->comparison = $params['comparison'] ?? 0;
        $dto->orderField = $params['orderField'] ?? null;
        $dto->orderDirection = $params['orderDirection'] ?? 'desc';
        $dto->maxMinutesToWait = $params['maxMinutesToWait'] ?? 2;
        $dto->downloadFileFormat = $params['downloadFileFormat'] ?? 'Csv';
        $dto->cacheMinutes = $params['cacheMinutes'] ?? 0;
        $dto->timezone = $params['timezone'] ?? null;
        $dto->addHour = $params['addHour'] ?? 0;
        $dto->dateGroup = $params['dateGroup'] ?? null;
        $dto->options = $params['options'] ?? [];
        $dto->relations = $params['relations'] ?? [];

        foreach ($params['filters'] ?? [] as $filter) {
            $dto->addFilter($filter['field'], $filter['operator'], $filter['value']);
        }

        return $dto;
    }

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
            'filters' => $this->filters->map(fn (FilterDTO $filter) => $filter->toArray())->toArray(),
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

    public function setCacheMinutes(?int $cacheMinutes): QueryFiltersDTO
    {
        $this->cacheMinutes = $cacheMinutes;

        return $this;
    }

    public function getWithoutGlobalFilters(): ?bool
    {
        return $this->withoutGlobalFilters;
    }

    public function setWithoutGlobalFilters(?bool $withoutGlobalFilters): QueryFiltersDTO
    {
        $this->withoutGlobalFilters = $withoutGlobalFilters;

        return $this;
    }

    public function getDateGroup(): ?string
    {
        return $this->dateGroup;
    }

    public function setDateGroup(?string $dateGroup): QueryFiltersDTO
    {
        $this->dateGroup = $dateGroup;

        return $this;
    }

    public function getTimezone(): ?int
    {
        return $this->timezone;
    }

    public function setTimezone(?int $timezone): QueryFiltersDTO
    {
        $this->timezone = $timezone;

        return $this;
    }

    public function getAddHour(): ?int
    {
        return $this->addHour;
    }

    public function setAddHour(?int $addHour): QueryFiltersDTO
    {
        $this->addHour = $addHour;

        return $this;
    }

    public function getDateFrom(): ?Carbon
    {
        return $this->dateFrom;
    }

    public function setDateFrom(?string $dateFrom): QueryFiltersDTO
    {
        $this->dateFrom = Carbon::parse($dateFrom);

        return $this;
    }

    public function getDateTo(): ?Carbon
    {
        return $this->dateTo;
    }

    public function setDateTo(?string $dateTo): QueryFiltersDTO
    {
        $this->dateTo = Carbon::parse($dateTo);

        return $this;
    }

    public function getDateFromComparison(): ?Carbon
    {
        return $this->dateFromComparison;
    }

    public function setDateFromComparison(?string $dateFromComparison): QueryFiltersDTO
    {
        $this->dateFromComparison = Carbon::parse($dateFromComparison);

        return $this;
    }

    public function getDateToComparison(): ?Carbon
    {
        return $this->dateToComparison;
    }

    public function setDateToComparison(?string $dateToComparison): QueryFiltersDTO
    {
        $this->dateToComparison = Carbon::parse($dateToComparison);

        return $this;
    }

    public function addFilter(string $field, string $operator, mixed $value): QueryFiltersDTO
    {
        $filter = new FilterDTO($field, $operator, $value);
        $this->filters->push($filter);

        return $this;
    }

    public function deleteFilter(string $field): QueryFiltersDTO
    {
        $this->filters = $this->filters->filter(fn (FilterDTO $filter) => $filter->getField() !== $field);

        return $this;
    }

    public function updateOrCreateFilter(string $field, string $operator, mixed $value): QueryFiltersDTO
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
     * @return Collection<int, FilterDTO>
     */
    public function getFilters(): Collection
    {
        return $this->filters;
    }

    public function getFilter(string $field): ?FilterDTO
    {
        return $this->filters
            ->filter(fn (FilterDTO $filter) => $filter->getField() === $field)
            ->first();
    }

    public function addOption(string $key, mixed $value): QueryFiltersDTO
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
    public function setRelations(array $relations): QueryFiltersDTO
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
    public function setColumns(array $columns): QueryFiltersDTO
    {
        $this->columns = $columns;

        return $this;
    }

    public function hasColumn(string $column): bool
    {
        return in_array($column, $this->getColumns());
    }

    public function addColumn(string $column): QueryFiltersDTO
    {
        $this->columns[] = $column;

        return $this;
    }

    public function isComparison(): bool
    {
        return $this->comparison;
    }

    public function setComparison(bool $comparison): QueryFiltersDTO
    {
        $this->comparison = $comparison;

        return $this;
    }

    public function getOrderField(): ?string
    {
        return $this->orderField;
    }

    public function setOrderField(?string $orderField): QueryFiltersDTO
    {
        $this->orderField = $orderField;

        return $this;
    }

    public function getOrderDirection(): ?string
    {
        return $this->orderDirection ?? 'desc';
    }

    public function setOrderDirection(?string $orderDirection): QueryFiltersDTO
    {
        $this->orderDirection = $orderDirection;

        return $this;
    }

    public function getPage(): ?int
    {
        return $this->page;
    }

    public function setPage(?int $page): QueryFiltersDTO
    {
        $this->page = max($page, 1);

        return $this;
    }

    public function getPerPage(): ?int
    {
        return $this->perPage;
    }

    public function setPerPage(?int $perPage): QueryFiltersDTO
    {
        $this->perPage = $perPage;

        return $this;
    }

    public function getMaxMinutesToWait(): int
    {
        return $this->maxMinutesToWait;
    }

    public function setMaxMinutesToWait(int $maxMinutesToWait): QueryFiltersDTO
    {
        $this->maxMinutesToWait = $maxMinutesToWait;

        return $this;
    }

    public function getDownloadFileFormat(): ?string
    {
        return $this->downloadFileFormat;
    }

    public function setDownloadFileFormat(?string $downloadFileFormat): QueryFiltersDTO
    {
        $this->downloadFileFormat = $downloadFileFormat;

        return $this;
    }

    public function __clone(): void
    {
        $this->filters = $this->filters->map(fn (FilterDTO $item) => clone $item);
        $this->dateFrom = $this->dateFrom ? clone $this->dateFrom : $this->dateFrom;
        $this->dateTo = $this->dateTo ? clone $this->dateTo : $this->dateTo;
        $this->dateFromComparison = $this->dateFromComparison ? clone $this->dateFromComparison : $this->dateFromComparison;
        $this->dateToComparison = $this->dateToComparison ? clone $this->dateToComparison : $this->dateToComparison;
    }
}

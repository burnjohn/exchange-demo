<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\ClickHouse\Models;

use ClickHouseDB\Client;
use ClickHouseDB\Statement;
use ClickHouseDB\Transport\StreamRead;
use Exchange\Infrastructure\ClickHouse\ClickHouseConnection;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Traits\Conditionable;
use Tinderbox\ClickhouseBuilder\Query\Builder as BaseBuilder;
use Tinderbox\ClickhouseBuilder\Query\Column;
use Tinderbox\ClickhouseBuilder\Query\Enums\Format;
use Tinderbox\ClickhouseBuilder\Query\Enums\Operator;
use Tinderbox\ClickhouseBuilder\Query\Enums\OrderDirection;
use Tinderbox\ClickhouseBuilder\Query\Expression;
use Tinderbox\ClickhouseBuilder\Query\Grammar;

class Builder extends BaseBuilder
{
    use Conditionable;

    protected string $tableSources;

    protected array $mappedColumns = [];

    private bool $withTotals = false;

    public function getMappedColumns(): array
    {
        return $this->mappedColumns;
    }

    public function setMappedColumns(array $mappedColumns): Builder
    {
        $this->mappedColumns = $mappedColumns;

        return $this;
    }

    public function __construct(?Client $client = null)
    {
        $this->grammar = new Grammar;

        /** @var ClickHouseConnection $connection */
        $connection = DB::connection('clickhouse');

        $this->client = $client ?? $connection->getClient();
    }

    public function select(...$columns): Builder
    {
        $columns = isset($columns[0]) && is_array($columns[0]) ? $columns[0] : $columns;

        if (empty($columns) || (count($columns) == 1 && empty($columns[0]))) {
            return $this;
        }

        $mappedColumns = $this->mapColumns($columns);
        $processedColumns = $this->processColumns($mappedColumns);
        foreach ($processedColumns as $col) {
            $this->columns[] = $col;
        }

        return $this;
    }

    public function selectRaw(...$columns): Builder
    {
        $columns = isset($columns[0]) && is_array($columns[0]) ? $columns[0] : $columns;

        if (empty($columns) || (count($columns) == 1 && empty($columns[0]))) {
            return $this;
        }

        $rawColumns = [];
        /** @var string[] $columns */
        foreach ($columns as $column) {
            $this->columns[] = (new Column($this))->name(new Expression($column));
        }

        $processedColumns = $this->processColumns($rawColumns);
        foreach ($processedColumns as $col) {
            $this->columns[] = $col;
        }

        return $this;
    }

    public function groupBy(...$columns)
    {
        $columns = isset($columns[0]) && is_array($columns[0]) ? $columns[0] : $columns;

        if (empty($columns) || (count($columns) == 1 && empty($columns[0]))) {
            return $this;
        }

        $processedColumns = $this->processColumns($columns, false);
        foreach ($processedColumns as $col) {
            $this->groups[] = $col;
        }

        return $this;
    }

    public function where($column, $operator = null, $value = null, string $concatOperator = Operator::AND): Builder
    {
        [$value, $operator] = $this->prepareValueAndOperator($value, $operator, func_num_args() == 2);

        if (is_string($column)) {
            $mappedColumn = ! empty($this->mappedColumns[$column])
                            ? new Expression($this->mapColumn((string) $column, false))
                            : new Expression($column);
        } else {
            $mappedColumn = $column;
        }

        $this->wheres[] = $this->assembleTwoElementsLogicExpression(
            $mappedColumn,
            $operator,
            $value,
            $concatOperator,
            'wheres'
        );

        return $this;
    }

    public function orWhere($column, $operator = null, $value = null): Builder
    {
        [$value, $operator] = $this->prepareValueAndOperator($value, $operator, func_num_args() == 2); // @phpstan-ignore-line

        if (is_string($column) && ! empty($this->mappedColumns[$column])) {
            $mappedColumn = new Expression($this->mapColumn((string) $column, false));
        } else {
            $mappedColumn = $column;
        }

        return $this->where($mappedColumn, $operator, $value, Operator::OR);
    }

    public function mapColumn(string $column, bool $withAliases = true): string
    {
        $alias = str_contains($column, ' as ') ? explode(' as ', $column)[1] : $column;
        $striptColumn = str_contains($column, ' as ') ? explode(' as ', $column)[0] : $column;

        // alias должен соcтоять только из букв и цифр
        $alias = preg_match('/^[a-zA-Z0-9_]+$/', $alias) ? $alias : 'field';

        // ищем:
        // - слова только с буквами
        // - слова которые могут содержать точку
        // - слова которые обернуты кавычками
        $mappedColumn = $striptColumn;
        preg_replace_callback(
            "/\w+[.]\w+|\w+|[']\w+[']|[`]\w+[`]/",
            function ($matches) use (&$mappedColumn) {
                // слово оборнутое в кавычки нужно оставить без изменения, так как это string
                $map = str_contains($matches[0], "'") || str_contains($matches[0], '`') ? $matches[0] : ($this->mappedColumns[$matches[0]] ?? $matches[0]);
                $mappedColumn = str_replace($matches[0], $map, $mappedColumn);

                return '';
            },
            $mappedColumn
        );

        return $mappedColumn.($withAliases ? " as $alias" : '');
    }

    public function mapColumns(array $columns): array
    {
        if (empty($this->mappedColumns)) {
            return $columns;
        }

        $mappedColumns = [];
        foreach ($columns as $column) {
            $mappedColumns[] = new Expression($this->mapColumn($column));
        }

        return $mappedColumns;
    }

    public function orderBy($column, string $direction = 'asc', ?string $collate = null)
    {
        if (empty($column)) {
            return $this;
        }

        $column = $this->processColumns([$column], false)[0];

        $direction = new OrderDirection(strtoupper($direction));

        $this->orders[] = [$column, $direction, $collate];

        return $this;
    }

    public function withTotals(): Builder
    {
        $this->withTotals = true;

        return $this;
    }

    public function selectConditionalAggregate(string $column, string $condition, string $alias): Builder
    {
        $expression = $this->mappedColumns[$column] ?? $column;
        $offset = 0;

        while (preg_match('/\b(sumMerge|sum|uniqCombined|groupUniqArray|minIf|min|max)\s*\(/i', $expression, $match, PREG_OFFSET_CAPTURE, $offset)) {
            $function = $match[1][0];
            $conditionalFunction = match (strtolower($function)) {
                'sum' => 'sumIf',
                'summerge' => 'sumMergeIf',
                'uniqcombined' => 'uniqCombinedIf',
                'groupuniqarray' => 'groupUniqArrayIf',
                'min', 'minif' => 'minIf',
                'max' => 'maxIf',
            };
            $start = $match[0][1];
            $openingParenthesis = $start + strlen($match[0][0]) - 1;
            $closingParenthesis = $this->findClosingParenthesis($expression, $openingParenthesis);
            $arguments = substr($expression, $openingParenthesis + 1, $closingParenthesis - $openingParenthesis - 1);
            if (strtolower($function) === 'minif') {
                $depth = 0;
                $separator = 0;
                for ($position = 0; $position < strlen($arguments); $position++) {
                    if ($arguments[$position] === '(') {
                        $depth++;
                    } elseif ($arguments[$position] === ')') {
                        $depth--;
                    } elseif ($arguments[$position] === ',' && $depth === 0) {
                        $separator = $position;
                    }
                }
                $arguments = substr($arguments, 0, $separator).', ('.trim(substr($arguments, $separator + 1)).') AND ('.$condition.')';
            } else {
                $arguments .= ', '.$condition;
            }
            $replacement = $conditionalFunction.'('.$arguments.')';
            $expression = substr_replace($expression, $replacement, $start, $closingParenthesis - $start + 1);
            $offset = $start + strlen($replacement);
        }

        return $this->selectRaw("$expression as $alias");
    }

    private function findClosingParenthesis(string $expression, int $openingParenthesis): int
    {
        $depth = 0;
        $length = strlen($expression);

        for ($position = $openingParenthesis; $position < $length; $position++) {
            if ($expression[$position] === '(') {
                $depth++;
            } elseif ($expression[$position] === ')' && --$depth === 0) {
                return $position;
            }
        }

        throw new \InvalidArgumentException("Unbalanced aggregate expression: $expression");
    }

    public function get(array $settings = []): Statement
    {
        $sql = $this->toSql();
        if ($this->withTotals) {
            $sql = str_replace(' ORDER BY ', ' WITH TOTALS ORDER BY ', $sql);
        }

        return $this->client->select($sql);
    }

    public function getRows(): array
    {
        return $this->get()->rows();
    }

    public function chunk(int $count, callable $callback): void
    {
        $offset = 0;
        do {
            $rows = $this->limit($count, $offset)->getRows();
            $callback($rows);
            $offset += $count;
        } while ($rows);
    }

    public function streamRows(callable $callback): void
    {
        foreach ($this->streamGenerator() as $row) {
            $callback($row);
        }
    }

    public function streamGenerator(): \Generator
    {
        $query = clone $this;
        $query->format('JSONEachRow');

        $stream = fopen('php://temp', 'w+');
        if ($stream === false) {
            throw new \RuntimeException('Unable to open temporary stream for ClickHouse response.');
        }

        try {
            $statement = $this->client->streamRead(new StreamRead($stream), $query->toSql());
            $statement->error();
            rewind($stream);

            while (($line = fgets($stream)) !== false) {
                $line = trim($line);
                if ($line === '') {
                    continue;
                }

                yield json_decode($line, true, 512, JSON_THROW_ON_ERROR);
            }
        } finally {
            fclose($stream);
        }
    }

    /**
     * For delete query
     *
     * @return $this
     */
    public function setSourcesTable(string $table): self
    {
        $this->tableSources = $table;

        return $this;
    }

    /**
     * Note! This is a heavy operation not designed for frequent use.
     */
    public function delete(): Statement
    {
        $table = $this->tableSources ?? $this->getFrom()->getTable();
        $sql = "ALTER TABLE $table DELETE ".$this->grammar->compileWheresComponent($this, $this->getWheres());

        return $this->client->write($sql);
    }

    public function format(string $format): Builder
    {
        $this->format = new Format($format);

        return $this;
    }

    /**
     * Makes clean instance of builder.
     */
    public function newQuery(): self
    {
        return new self($this->client);
    }

    public function paginate(int $page = 1, int $perPage = 15): LengthAwarePaginator
    {
        $results = $this->limit($perPage, $perPage * ($page - 1))->get();
        $count = $results->countAll();

        return new LengthAwarePaginator(
            $results,
            $count,
            $perPage,
            $page
        );
    }
}

<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\ClickHouse\Models;

use ClickHouseDB\Client;
use ClickHouseDB\Statement;
use Exception;
use Exchange\Infrastructure\ClickHouse\ClickHouseConnection;
use Illuminate\Contracts\Events\Dispatcher;
use Illuminate\Database\Eloquent\Concerns\HasAttributes;
use Illuminate\Database\Eloquent\Concerns\HasEvents;
use Illuminate\Database\Eloquent\Concerns\HidesAttributes;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ClickHouseBaseModel
{
    use HasAttributes;
    use HasEvents;
    use HidesAttributes;

    /**
     * The table associated with the model.
     */
    protected string $table;

    /**
     * The table associated with the model.
     */
    protected string $connection;

    /**
     * The database associated with the model.
     */
    protected string $database = '';

    /**
     * @var array<string, string>
     */
    protected array $mappedColumns = [];

    /**
     * Value of the statistics table this model reads; its metric expressions come from the metric registry.
     */
    protected string $statisticsTable = '';

    /**
     * @var (\Closure(string): array<string, string>)|null
     */
    private static ?\Closure $metricResolver = null;

    /**
     * Metric expressions are compiled from the metric registry; the infrastructure layer installs the resolver
     * (the models do not depend on the registry).
     *
     * @param  (\Closure(string): array<string, string>)|null  $resolver
     */
    public static function resolveMetricsUsing(?\Closure $resolver): void
    {
        self::$metricResolver = $resolver;
    }

    /**
     * Dimensions of the model plus the metric expressions the registry compiles for its table.
     *
     * @return array<string, string>
     */
    protected function columnMap(): array
    {
        if ($this->statisticsTable === '') {
            return $this->mappedColumns;
        }
        if (self::$metricResolver === null) {
            throw new \LogicException('No metric resolver installed; the ClickHouse service provider is not booted.');
        }

        return [...$this->mappedColumns, ...(self::$metricResolver)($this->statisticsTable)];
    }

    /**
     * Use this only when you have Buffer table engine for inserts
     *
     * @link https://clickhouse.tech/docs/ru/engines/table-engines/special/buffer/
     */
    protected string $tableForInserts;

    /**
     * Use this field for OPTIMIZE TABLE OR ALTER TABLE (also DELETE) queries
     */
    protected string $tableSources;

    /**
     * Indicates if the model exists.
     */
    public bool $exists = false;

    /**
     * The event dispatcher instance.
     */
    protected static Dispatcher $dispatcher;

    final public function __construct() {}

    public function getConnection(): string
    {
        return $this->connection;
    }

    public function getDatabase(): ?string
    {
        return $this->database;
    }

    public function setConnection(string $connection): ClickHouseBaseModel
    {
        $this->connection = $connection;

        return $this;
    }

    /**
     * Get the table associated with the model.
     */
    public function getTable(): string
    {
        return $this->table ?? Str::snake(Str::pluralStudly(class_basename($this)));
    }

    /**
     * Get the table name for insert queries
     */
    public function getTableForInserts(): string
    {
        return $this->tableForInserts ?? $this->getTable();
    }

    /**
     * Use this field for OPTIMIZE TABLE OR ALTER TABLE (also DELETE) queries
     */
    public function getTableSources(): string
    {
        return $this->tableSources ?? $this->getTable();
    }

    public static function getClient(): Client
    {
        /** @var ClickHouseConnection $connection */
        $connection = DB::connection((new static)->getConnection());
        $client = $connection->getClient();

        $database = (new static)->getDatabase();
        if ($database) {
            $client->database($database);
        }

        return $client;
    }

    public function newClient(): Client
    {
        /** @var ClickHouseConnection $connection */
        $connection = DB::connection($this->getConnection());
        $client = $connection->getClient();

        $database = $this->getDatabase();
        if ($database) {
            $client->database($database);
        }

        return $client;
    }

    public static function getTablePrefix(): string
    {
        return DB::connection((new static)->getConnection())->getConfig('prefix') ?? '';
    }

    /**
     * @return array<int, string>
     */
    public static function getAvailableColumns(): array
    {
        $columns = array_filter((new static)->columnMap(), function ($item) {
            return ! empty($item);
        }, ARRAY_FILTER_USE_BOTH);

        return array_keys($columns);
    }

    public static function query(): Builder
    {
        $model = new static;

        return (new Builder(static::getClient()))
            ->setMappedColumns($model->columnMap())
            ->from(static::getTablePrefix().$model->getTable());
    }

    public function newQuery(): Builder
    {
        return (new Builder($this->newClient()))
            ->setMappedColumns($this->columnMap())
            ->from(static::getTablePrefix().$this->getTable());
    }

    /**
     * Create and return an un-saved model instance.
     *
     * @param  array<string, mixed>  $attributes
     * @return static
     */
    public static function make(array $attributes = [])
    {
        $model = new static;
        $model->fill($attributes);

        return $model;
    }

    /**
     * Save a new model and return the instance.
     *
     * @param  array<string, mixed>  $attributes
     * @return static
     *
     * @throws Exception
     */
    public static function create(array $attributes = [])
    {
        $model = static::make($attributes);
        $model->fireModelEvent('creating', false);

        if ($model->save()) {
            $model->fireModelEvent('created', false);
        }

        return $model;
    }

    /**
     * Fill the model with an array of attributes.
     *
     * @param  array<string, mixed>  $attributes
     * @return $this
     */
    public function fill(array $attributes): self
    {
        foreach ($attributes as $key => $value) {
            $this->setAttribute($key, $value);
        }

        return $this;
    }

    /**
     * Save the model to the database.
     *
     * @param  array<int|string, mixed>  $options
     *
     * @throws Exception
     */
    public function save(array $options = []): bool
    {
        if ($this->exists) {
            throw new Exception('Clickhouse does not allow update rows');
        }
        $this->exists = ! static::insertAssoc([$this->getAttributes()])->isError();

        $this->fireModelEvent('saved', false);

        return $this->exists;
    }

    /**
     * Bulk insert into Clickhouse database
     *
     * @param  array<int|string, mixed>  $rows
     *
     * @deprecated use insertBulk
     */
    public static function insert(array $rows): Statement
    {
        return static::getClient()->insert((new static)->getTableForInserts(), $rows);
    }

    /**
     * Bulk insert into Clickhouse database
     *
     * @param  array<int, array<int, mixed>>  $rows
     * @param  array<int, string>  $columns
     *
     * @example MyModel::insertBulk([['model 1', 1], ['model 2', 2]], ['model_name', 'some_param']);
     */
    public static function insertBulk(array $rows, array $columns = []): Statement
    {
        return static::getClient()->insert((new static)->getTableForInserts(), $rows, $columns);
    }

    /**
     * Prepare each row by calling static::prepareFromRequest to bulk insert into database
     *
     * @param  array<int, array<int, mixed>>  $rows
     * @param  array<int, string>  $columns
     */
    public static function prepareAndInsert(array $rows, array $columns = []): Statement
    {
        $rows = array_map(
            fn (array $row) => static::prepareFromRequest($row, $columns),
            $rows
        );

        return static::getClient()
            ->insert((new static)->getTableForInserts(), $rows, $columns);
    }

    /**
     * Bulk insert rows as associative array into Clickhouse database
     *
     * @param  array<int|string, mixed>  $rows
     *
     * @example MyModel::insertAssoc([['model_name' => 'model 1', 'some_param' => 1], ['model_name' => 'model 2', 'some_param' => 2]]);
     */
    public static function insertAssoc(array $rows): Statement
    {
        $rows = array_values($rows);
        if (isset($rows[0]) && isset($rows[1])) {
            $keys = array_keys($rows[0]);
            foreach ($rows as &$row) {
                $row = array_replace(array_flip($keys), $row);
            }
        }

        return static::getClient()->insertAssocBulk((new static)->getTableForInserts(), $rows);
    }

    /**
     * Prepare each row by calling static::prepareAssocFromRequest to bulk insert into database
     *
     * @param  array<int|string, mixed>  $rows
     */
    public static function prepareAndInsertAssoc(array $rows): Statement
    {
        $rows = array_map(
            fn (array $row) => static::prepareAssocFromRequest($row),
            $rows
        );

        return static::insertAssoc($rows);
    }

    /**
     * Prepare row to insert into DB, non associative array
     * Need to overwrite in nested models
     *
     * @param  array<int|string, mixed>  $row
     * @param  array<int, string>  $columns
     * @return array<int|string, mixed>
     */
    public static function prepareFromRequest(array $row, array $columns = []): array
    {
        return $row;
    }

    /**
     * Prepare row to insert into DB, associative array
     * Need to overwrite in nested models
     *
     * @param  array<int|string, mixed>  $row
     * @return array<int|string, mixed>
     */
    public static function prepareAssocFromRequest(array $row): array
    {
        return $row;
    }

    /**
     * Necessary stub for HasAttributes trait
     *
     * @return array<int|string, mixed>
     */
    public function getCasts(): array
    {
        return $this->casts;
    }

    /**
     * Necessary stub for HasAttributes trait
     */
    public function usesTimestamps(): bool
    {
        return false;
    }

    /**
     * Necessary stub for HasAttributes trait
     *
     * @param  string  $key
     */
    public function getRelationValue($key): null
    {
        return null;
    }

    /**
     * Dynamically retrieve attributes on the model.
     *
     * @return mixed
     */
    public function __get(string $key)
    {
        return $this->getAttribute($key);
    }

    /**
     * Dynamically set attributes on the model.
     */
    public function __set(string $key, mixed $value): void
    {
        $this->setAttribute($key, $value);
    }

    /**
     * Optimize table. Using for ReplacingMergeTree, etc.
     *
     * @source https://clickhouse.tech/docs/ru/sql-reference/statements/optimize/
     */
    public static function optimize(bool $final = false, ?string $partition = null): Statement
    {
        $sql = 'OPTIMIZE TABLE '.(new static)->getTableSources();
        if ($partition) {
            $sql .= " PARTITION $partition";
        }
        if ($final) {
            $sql .= ' FINAL';
        }

        return static::getClient()->write($sql);
    }

    public static function truncate(): Statement
    {
        return static::getClient()->write('TRUNCATE TABLE '.(new static)->getTableSources());
    }
}

<?php

namespace Exchange\Infrastructure\ClickHouse\Query;

use DateTimeInterface;
use Illuminate\Contracts\Support\Arrayable;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use ReflectionClass;
use ReflectionProperty;
use stdClass;

abstract class AbstractDTO
{
    /**
     * @var array<int, string>
     */
    protected array $exceptKeys = [];

    /**
     * @var array<int, string>
     */
    protected array $onlyKeys = [];

    /**
     * Динамическое заполнение объекта DTO и возвращает экземпляр.
     *
     * @param  array<string, mixed>  $parameters  Данные для заполнения DTO.
     * @return static
     */
    public static function createFromArray(array $parameters = []): self
    {
        $class = new ReflectionClass(static::class);
        $self = new (static::class);

        foreach ($class->getProperties(ReflectionProperty::IS_PRIVATE) as $reflectionProperty) {
            $property = $reflectionProperty->getName();
            $setter = 'set'.ucfirst(Str::camel($property));

            $keys = [$property, Str::camel($property), Str::snake($property)];

            foreach ($keys as $key) {
                if (array_key_exists($key, $parameters) && method_exists($self, $setter)) {
                    $self->{$setter}($parameters[$key]);
                    break;
                }
            }
        }

        return $self;
    }

    /**
     * @return array<string, mixed>
     */
    public function all(): array
    {
        $data = [];

        $class = new ReflectionClass(static::class);

        $properties = $class->getProperties(ReflectionProperty::IS_PUBLIC);
        foreach ($properties as $reflectionProperty) {
            // Skip static properties
            if ($reflectionProperty->isStatic()) {
                continue;
            }

            $data[$reflectionProperty->getName()] = $reflectionProperty->getValue($this);
        }

        $properties = $class->getProperties(ReflectionProperty::IS_PRIVATE);
        foreach ($properties as $reflectionProperty) {
            // Skip static properties
            if ($reflectionProperty->isStatic()) {
                continue;
            }

            $data[$reflectionProperty->getName()] = $reflectionProperty->getValue($this);
        }

        $properties = $class->getProperties(ReflectionProperty::IS_PRIVATE);

        foreach ($properties as $reflectionProperty) {
            // Skip static properties
            if ($reflectionProperty->isStatic()) {
                continue;
            }

            $data[$reflectionProperty->getName()] = $reflectionProperty->getValue($this);
        }

        return $data;
    }

    /**
     * @return static
     */
    public function only(string ...$keys): AbstractDTO
    {
        $dataTransferObject = clone $this;
        /** @var array<int, string> $onlyKeys */
        $onlyKeys = [...$this->onlyKeys, ...$keys];
        $dataTransferObject->onlyKeys = $onlyKeys;

        return $dataTransferObject;
    }

    /**
     * @return static
     */
    public function except(string ...$keys): AbstractDTO
    {
        $dataTransferObject = clone $this;
        /** @var array<int, string> $exceptKeys */
        $exceptKeys = [...$this->exceptKeys, ...$keys];

        $dataTransferObject->exceptKeys = $exceptKeys;

        return $dataTransferObject;
    }

    public function clear(): static
    {
        $dataTransferObject = clone $this;

        $class = new ReflectionClass(static::class);
        $properties = $class->getDefaultProperties();

        foreach ($properties as $property => $defaultValue) {
            $dataTransferObject->$property = $defaultValue;
        }

        return $dataTransferObject;
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        if (count($this->onlyKeys)) {
            $array = Arr::only($this->all(), $this->onlyKeys);
        } else {
            $array = Arr::except($this->all(), $this->exceptKeys);
        }

        return $this->parseArray($array);
    }

    /**
     * @param  array<string, mixed>  $array
     * @return array<string, mixed>
     */
    protected function parseArray(array $array): array
    {
        foreach ($array as $key => $value) {
            if ($value instanceof Collection) {
                $array[$key] = $value->map(function ($value) {
                    if ($value instanceof Arrayable || $value instanceof AbstractDTO) {
                        return $value->toArray();
                    } elseif ($value instanceof DateTimeInterface) {
                        return $value->format('Y-m-d H:i:s');
                    } else {
                        return $value;
                    }
                })->all();

                continue;
            }

            if ($value instanceof AbstractDTO) {
                $array[$key] = $value->toArray();

                continue;
            }

            if ($value instanceof stdClass) {
                $array[$key] = (array) $value;

                continue;
            }

            if ($value instanceof DateTimeInterface) {
                $array[$key] = $value->format('Y-m-d H:i:s');

                continue;
            }

            if (! is_array($value)) {
                continue;
            }

            $array[$key] = $this->parseArray($value);
        }

        return $array;
    }
}

<?php

namespace Exchange\Infrastructure\ClickHouse\Query;

class QueryFilter extends AbstractDTO
{
    private string $field;

    private string $operator;

    private mixed $value;

    public function __construct(string $field, string $operator, mixed $value)
    {
        $this->field = $field;
        $this->operator = $operator;
        $this->value = $value;
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            'field' => $this->field,
            'operator' => $this->operator,
            'value' => $this->value,
        ];
    }

    public function getField(): string
    {
        return $this->field;
    }

    public function setField(string $field): QueryFilter
    {
        $this->field = $field;

        return $this;
    }

    public function getOperator(): string
    {
        return $this->operator;
    }

    public function setOperator(string $operator): QueryFilter
    {
        $this->operator = $operator;

        return $this;
    }

    public function getValue(): mixed
    {
        return $this->value;
    }

    public function setValue(mixed $value): QueryFilter
    {
        $this->value = $value;

        return $this;
    }
}

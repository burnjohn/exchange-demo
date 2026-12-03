<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\Export;

use Maatwebsite\Excel\Concerns\FromArray;

/** A heading row of the response keys, then the rows as the screen shows them. */
final class RowsExport implements FromArray
{
    /**
     * @param  array<int, array<string, mixed>>  $rows
     */
    public function __construct(private readonly array $rows) {}

    /**
     * @return array<int, array<int, mixed>>
     */
    public function array(): array
    {
        if ($this->rows === []) {
            return [];
        }

        $keys = array_keys($this->rows[0]);

        return [
            $keys,
            ...array_map(fn (array $row): array => array_map(fn (string $key): mixed => $row[$key] ?? null, $keys), $this->rows),
        ];
    }
}

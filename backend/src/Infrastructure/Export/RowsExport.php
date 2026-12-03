<?php

declare(strict_types=1);

namespace Exchange\Infrastructure\Export;

use Maatwebsite\Excel\Concerns\FromArray;

/** A heading row of the response keys, then the rows as the screen shows them, then the Total row if there is one. */
final class RowsExport implements FromArray
{
    /**
     * @param  array<int, array<string, mixed>>  $rows
     * @param  array<string, mixed>|null  $total  values under the same keys as the rows
     */
    public function __construct(
        private readonly array $rows,
        private readonly ?array $total = null,
    ) {}

    /**
     * @return array<int, array<int, mixed>>
     */
    public function array(): array
    {
        if ($this->rows === []) {
            return [];
        }

        $keys = array_keys($this->rows[0]);

        $line = fn (array $row): array => array_map(fn (string $key): mixed => $row[$key] ?? null, $keys);

        return [
            $keys,
            ...array_map($line, $this->rows),
            ...($this->total === null ? [] : [$line($this->total)]),
        ];
    }
}

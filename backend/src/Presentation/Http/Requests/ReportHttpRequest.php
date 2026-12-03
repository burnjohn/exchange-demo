<?php

declare(strict_types=1);

namespace Exchange\Presentation\Http\Requests;

use Exchange\Domain\Reporting\ReportFilter;
use Exchange\Domain\Reporting\ReportRequest;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;

/**
 * The shape of a report request. Which names are allowed is the report definition's job, not this class's:
 * it only guarantees types, and refuses fields the contract does not have (no `columns`, no free-form `field`).
 */
final class ReportHttpRequest extends FormRequest
{
    private const string DATE = '/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}:\d{2})?$/';

    private const array FIELDS = [
        'dateFrom', 'dateTo', 'dateFromComparison', 'dateToComparison', 'comparison', 'dimensions', 'metrics', 'filters',
        'dateGroup', 'orderField', 'orderDirection', 'page', 'perPage', 'cacheMinutes', 'format',
    ];

    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'dateFrom' => ['required', 'string', 'regex:'.self::DATE],
            'dateTo' => ['required', 'string', 'regex:'.self::DATE],
            'dateFromComparison' => ['nullable', 'string', 'regex:'.self::DATE],
            'dateToComparison' => ['nullable', 'string', 'regex:'.self::DATE],
            'comparison' => ['sometimes', 'boolean'],
            'dimensions' => ['present', 'array'],
            'dimensions.*' => ['string'],
            'metrics' => ['present', 'array'],
            'metrics.*' => ['string'],
            'filters' => ['sometimes', 'array'],
            'filters.*' => ['array:name,operator,value'],
            'filters.*.name' => ['required', 'string'],
            'filters.*.operator' => ['required', 'string', 'in:'.implode(',', ReportFilter::OPERATORS)],
            'filters.*.value' => ['nullable'],
            'dateGroup' => ['nullable', 'string'],
            'orderField' => ['nullable', 'string'],
            'orderDirection' => ['nullable', 'in:asc,desc'],
            'page' => ['sometimes', 'integer', 'min:1'],
            'perPage' => ['sometimes', 'integer', 'min:1'],
            'cacheMinutes' => ['sometimes', 'integer', 'min:0'],
            'format' => ['sometimes', 'in:csv,xlsx'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            foreach (array_diff(array_keys($this->all()), self::FIELDS) as $unknown) {
                $validator->errors()->add((string) $unknown, "The field \"{$unknown}\" is not part of the report contract.");
            }
        });
    }

    public function exportFormat(): string
    {
        return (string) ($this->validated()['format'] ?? 'csv');
    }

    public function toReportRequest(): ReportRequest
    {
        $data = $this->validated();

        return new ReportRequest(
            dateFrom: $data['dateFrom'],
            dateTo: $data['dateTo'],
            dimensions: array_values($data['dimensions']),
            metrics: array_values($data['metrics']),
            filters: array_map(
                fn (array $f): ReportFilter => new ReportFilter($f['name'], $f['operator'], $f['value'] ?? null),
                array_values($data['filters'] ?? []),
            ),
            dateFromComparison: $data['dateFromComparison'] ?? null,
            dateToComparison: $data['dateToComparison'] ?? null,
            comparison: (bool) ($data['comparison'] ?? false),
            dateGroup: $data['dateGroup'] ?? null,
            orderField: $data['orderField'] ?? null,
            orderDirection: $data['orderDirection'] ?? null,
            page: (int) ($data['page'] ?? 1),
            perPage: (int) ($data['perPage'] ?? 300_000),
            cacheMinutes: (int) ($data['cacheMinutes'] ?? 0),
        );
    }
}

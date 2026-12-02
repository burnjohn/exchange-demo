<?php

namespace Modules\Statistic\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class QueryFiltersRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, string|array<int, string>>
     */
    public static function rules(): array
    {
        return [
            'cacheMinutes' => 'sometimes|integer',
            'dateFrom' => ['required', 'regex:/^\d{4}-\d{2}-\d{2}(\s\d{2}:\d{2}:\d{2})?$/'],
            'dateTo' => ['required', 'regex:/^\d{4}-\d{2}-\d{2}(\s\d{2}:\d{2}:\d{2})?$/'],
            'comparison' => 'sometimes|boolean',
            'dateFromComparison' => ['nullable', 'regex:/^\d{4}-\d{2}-\d{2}(\s\d{2}:\d{2}:\d{2})?$/'],
            'dateToComparison' => ['nullable', 'regex:/^\d{4}-\d{2}-\d{2}(\s\d{2}:\d{2}:\d{2})?$/'],
            'page' => 'integer',
            'perPage' => 'integer',
            'columns' => 'array|required',
            'orderField' => 'string|nullable',
            'orderDirection' => 'string|nullable',
            'downloadFileFormat' => 'string|nullable',
            'maxMinutesToWait' => 'integer|nullable',
            'timezone' => 'integer|nullable',
            'addHour' => 'integer|nullable',
            'dateGroup' => 'string|nullable',

            'filters' => 'array',
            'filters.*.field' => ['required', 'string'],
            'filters.*.operator' => ['required', 'string', 'in:=,!=,<,<=,>,>=,LIKE,IN,NOT IN'],
            'filters.*.value' => 'nullable',

            'options' => 'sometimes|array',
            'relations' => 'sometimes|array',
        ];
    }
}

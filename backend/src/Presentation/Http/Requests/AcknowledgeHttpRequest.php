<?php

declare(strict_types=1);

namespace Exchange\Presentation\Http\Requests;

use Exchange\Domain\Insights\Anomalies;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;

/** Acknowledge one anomaly: which company, day and metric, and the note. */
final class AcknowledgeHttpRequest extends FormRequest
{
    private const string DATE = '/^\d{4}-\d{2}-\d{2}$/';

    private const array FIELDS = ['companyId', 'day', 'metric', 'note', 'acknowledgedBy'];

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'companyId' => ['required', 'integer', 'exists:companies,id'],
            'day' => ['required', 'string', 'regex:'.self::DATE, 'date_format:Y-m-d'],
            'metric' => ['required', 'in:'.implode(',', Anomalies::METRICS)],
            'note' => ['required', 'string', 'min:1', 'max:500'],
            'acknowledgedBy' => ['sometimes', 'string', 'max:120'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            foreach (array_diff(array_keys($this->all()), self::FIELDS) as $unknown) {
                $validator->errors()->add((string) $unknown, "The field \"{$unknown}\" is not part of an acknowledgement.");
            }
        });
    }
}

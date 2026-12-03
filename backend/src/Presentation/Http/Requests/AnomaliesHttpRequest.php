<?php

declare(strict_types=1);

namespace Exchange\Presentation\Http\Requests;

use Exchange\Domain\Insights\Anomalies;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;

/** The request of `insights/anomalies` and its export: a day, a metric, optionally a threshold and one company. */
final class AnomaliesHttpRequest extends FormRequest
{
    private const string DATE = '/^\d{4}-\d{2}-\d{2}$/';

    private const array FIELDS = ['day', 'metric', 'threshold', 'companyId'];

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'day' => ['required', 'string', 'regex:'.self::DATE, 'date_format:Y-m-d'],
            'metric' => ['required', 'in:'.implode(',', Anomalies::METRICS)],
            'threshold' => ['nullable', 'numeric', 'min:'.Anomalies::MIN_THRESHOLD, 'max:'.Anomalies::MAX_THRESHOLD],
            'companyId' => ['nullable', 'integer', 'min:1'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            foreach (array_diff(array_keys($this->all()), self::FIELDS) as $unknown) {
                $validator->errors()->add((string) $unknown, "The field \"{$unknown}\" is not part of the anomaly request.");
            }
        });
    }
}

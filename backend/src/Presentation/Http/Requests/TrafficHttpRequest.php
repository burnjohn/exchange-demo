<?php

declare(strict_types=1);

namespace Exchange\Presentation\Http\Requests;

use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;

/**
 * The request of `traffic`: a period and a measure, and optionally a company with its side, a manager or a side.
 * Only the shape is checked here (allow-listed fields, enums, integer ids). Which of them the persona may send is
 * the use case's decision, so a buyer or seller that sends a company, manager or foreign side gets 422 and no data.
 */
final class TrafficHttpRequest extends FormRequest
{
    private const string DATE = '/^\d{4}-\d{2}-\d{2}$/';

    private const array FIELDS = ['period', 'measure', 'companyId', 'side', 'managerId'];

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
            'period' => ['required', 'array:from,to'],
            'period.from' => ['required', 'string', 'regex:'.self::DATE, 'date_format:Y-m-d'],
            'period.to' => ['required', 'string', 'regex:'.self::DATE, 'date_format:Y-m-d', 'after_or_equal:period.from'],
            'measure' => ['required', 'in:money,impressions'],
            'companyId' => ['nullable', 'integer', 'min:1'],
            'side' => ['nullable', 'in:buyer,seller'],
            'managerId' => ['nullable', 'integer', 'min:1'],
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
}

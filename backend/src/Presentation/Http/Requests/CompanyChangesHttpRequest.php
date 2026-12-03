<?php

declare(strict_types=1);

namespace Exchange\Presentation\Http\Requests;

use Exchange\Domain\Reporting\CompanyChanges;
use Exchange\Presentation\Http\Middleware\RequireActor;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;

/** The request of `company-changes`: a period, and optionally the baseline, one manager and one kind. Nothing else. */
final class CompanyChangesHttpRequest extends FormRequest
{
    private const string DATE = '/^\d{4}-\d{2}-\d{2}$/';

    private const array FIELDS = ['period', 'compare', 'manager', 'kind'];

    /** Exchange only: a buyer or seller is refused (403) before anything else is looked at. */
    public function authorize(): bool
    {
        $actor = $this->attributes->get(RequireActor::ATTRIBUTE);

        return $actor === null || $actor->isExchange();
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
            'compare' => ['sometimes', 'in:previous,year'],
            'manager' => ['nullable', 'integer', 'min:1'],
            'kind' => ['nullable', 'in:'.implode(',', CompanyChanges::KINDS)],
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

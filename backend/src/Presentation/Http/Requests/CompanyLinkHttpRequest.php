<?php

declare(strict_types=1);

namespace Exchange\Presentation\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** Body of POST /companies/links: two account ids, nothing else. */
final class CompanyLinkHttpRequest extends FormRequest
{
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
            'supplyAccountId' => ['required', 'integer', 'min:1'],
            'demandAccountId' => ['required', 'integer', 'min:1'],
        ];
    }
}

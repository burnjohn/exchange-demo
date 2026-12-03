<?php

declare(strict_types=1);

namespace Exchange\Presentation\Http\Controllers;

use Exchange\Application\Company\CompanyAccessDenied;
use Exchange\Application\Company\LinkCompanyAccounts;
use Exchange\Application\Company\ListCompanyLinks;
use Exchange\Application\Company\SuggestLinks;
use Exchange\Domain\Access\Actor;
use Exchange\Domain\Company\AccountAlreadyLinked;
use Exchange\Domain\Company\CompanyLink;
use Exchange\Domain\Company\UnknownAccount;
use Exchange\Presentation\Http\Middleware\RequireActor;
use Exchange\Presentation\Http\Requests\CompanyLinkHttpRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/** Company links and suggestions (exchange only; buyer and seller get 403). */
final class CompanyController
{
    public function links(Request $request, ListCompanyLinks $listLinks): JsonResponse
    {
        try {
            $links = $listLinks->handle($this->actor($request));
        } catch (CompanyAccessDenied $e) {
            return $this->forbidden($e);
        }

        return response()->json(['data' => array_map($this->linkBody(...), $links)]);
    }

    public function link(CompanyLinkHttpRequest $request, LinkCompanyAccounts $linkAccounts): JsonResponse
    {
        try {
            $link = $linkAccounts->handle($this->actor($request), (int) $request->validated('supplyAccountId'), (int) $request->validated('demandAccountId'));
        } catch (CompanyAccessDenied $e) {
            return $this->forbidden($e);
        } catch (UnknownAccount $e) {
            throw ValidationException::withMessages(['supplyAccountId' => [$e->getMessage()]]);
        } catch (AccountAlreadyLinked $e) {
            throw ValidationException::withMessages(['accounts' => [$e->getMessage()]]);
        }

        return response()->json($this->linkBody($link), 201);
    }

    public function suggestions(Request $request, SuggestLinks $suggestLinks): JsonResponse
    {
        try {
            $suggestions = $suggestLinks->handle($this->actor($request));
        } catch (CompanyAccessDenied $e) {
            return $this->forbidden($e);
        }

        return response()->json(['data' => array_map(fn ($s): array => [
            'supplyAccountId' => $s->supplyAccountId,
            'supplyName' => $s->supplyName,
            'demandAccountId' => $s->demandAccountId,
            'demandName' => $s->demandName,
            'score' => $s->score,
        ], $suggestions)]);
    }

    /**
     * @return array<string, mixed>
     */
    private function linkBody(CompanyLink $link): array
    {
        return [
            'companyId' => $link->companyId,
            'supplyAccountId' => $link->supplyAccountId,
            'demandAccountId' => $link->demandAccountId,
            'linkedBy' => $link->linkedBy,
            'linkedAt' => $link->linkedAt->format(DATE_ATOM),
        ];
    }

    private function forbidden(CompanyAccessDenied $e): JsonResponse
    {
        return response()->json(['message' => $e->getMessage()], 403);
    }

    private function actor(Request $request): Actor
    {
        /** @var Actor $actor */
        $actor = $request->attributes->get(RequireActor::ATTRIBUTE);

        return $actor;
    }
}

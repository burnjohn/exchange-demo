<?php

declare(strict_types=1);

namespace Exchange\Application\Company;

use Exchange\Domain\Access\Actor;
use Exchange\Domain\Company\CompanyRepository;
use Exchange\Domain\Company\LinkSuggestion;
use Exchange\Domain\Company\NameSimilarity;

/** Suggests pairs of not yet linked accounts whose normalized names look alike. Nothing is stored. */
final class SuggestLinks
{
    use EnsuresExchange;

    /** Pairs scoring below this are not suggested. */
    public const float MIN_SCORE = 0.8;

    public function __construct(private readonly CompanyRepository $companies) {}

    /**
     * @return list<LinkSuggestion> best first; equal scores by supply id, then demand id
     *
     * @throws CompanyAccessDenied
     */
    public function handle(Actor $actor): array
    {
        $this->ensureExchange($actor);

        $linkedSupply = [];
        $linkedDemand = [];
        foreach ($this->companies->links() as $link) {
            $linkedSupply[$link->supplyAccountId] = true;
            $linkedDemand[$link->demandAccountId] = true;
        }

        $suggestions = [];
        foreach ($this->companies->supplyAccounts() as $supply) {
            if (isset($linkedSupply[$supply->id])) {
                continue;
            }
            foreach ($this->companies->demandAccounts() as $demand) {
                if (isset($linkedDemand[$demand->id])) {
                    continue;
                }
                $score = NameSimilarity::score($supply->name, $demand->name);
                if ($score >= self::MIN_SCORE) {
                    $suggestions[] = new LinkSuggestion($supply->id, $supply->name, $demand->id, $demand->name, $score);
                }
            }
        }

        usort($suggestions, fn (LinkSuggestion $a, LinkSuggestion $b): int => [$b->score, $a->supplyAccountId, $a->demandAccountId] <=> [$a->score, $b->supplyAccountId, $b->demandAccountId]);

        return $suggestions;
    }
}

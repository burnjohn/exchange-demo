<?php

declare(strict_types=1);

namespace Exchange\Application\Insights;

use Exchange\Domain\Access\Actor;
use Exchange\Domain\Insights\Acknowledgement;
use Exchange\Domain\Insights\AcknowledgementRepository;

/** The history of acknowledgements, optionally only those whose note mentions a text. Exchange only. */
final class ListAcknowledgements
{
    public function __construct(private readonly AcknowledgementRepository $acknowledgements) {}

    /**
     * @return list<Acknowledgement>
     *
     * @throws InsightsNotAllowed a buyer or seller asked
     */
    public function handle(Actor $actor, ?string $search = null): array
    {
        if (! $actor->isExchange()) {
            throw InsightsNotAllowed::forPersona($actor->persona->value);
        }

        return $this->acknowledgements->search($search === '' ? null : $search);
    }
}

<?php

declare(strict_types=1);

namespace Exchange\Application\Insights;

use DateTimeImmutable;
use Exchange\Domain\Access\Actor;
use Exchange\Domain\Insights\Acknowledgement;
use Exchange\Domain\Insights\AcknowledgementRepository;
use Exchange\Domain\Insights\AlertRelay;

/** Someone looked at an anomaly and says why it happened; the finance desk is told through the relay. */
final class AcknowledgeAnomaly
{
    public function __construct(
        private readonly AcknowledgementRepository $acknowledgements,
        private readonly AlertRelay $relay,
    ) {}

    /**
     * @param  string|null  $acknowledgedBy  the name to show; the UI sends the person's name, else the actor's label
     */
    public function handle(Actor $actor, int $companyId, string $day, string $metric, string $note, ?string $acknowledgedBy = null): Acknowledgement
    {
        $saved = $this->acknowledgements->save(new Acknowledgement(
            $companyId,
            $day,
            $metric,
            $note,
            $acknowledgedBy ?? $actor->label,
            new DateTimeImmutable,
        ));

        $this->relay->acknowledged($saved);

        return $saved;
    }
}

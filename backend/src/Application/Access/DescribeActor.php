<?php

declare(strict_types=1);

namespace Exchange\Application\Access;

use Exchange\Domain\Access\AccessPolicy;
use Exchange\Domain\Access\Actor;
use Exchange\Domain\Access\Persona;
use Exchange\Domain\Reporting\ReportCatalog;

/** `GET /me`: the actor and what the UI may offer. Capabilities only hide elements; the server enforces access. */
final class DescribeActor
{
    public function __construct(
        private readonly ReportCatalog $catalog,
        private readonly AccessPolicy $policy,
        private readonly bool $personaSwitcherEnabled,
    ) {}

    /**
     * @return array{persona: string, company: array{id: int, name: string, sides: list<string>}|null, capabilities: list<string>, personaSwitcherEnabled: bool}
     */
    public function handle(Actor $actor): array
    {
        return [
            'persona' => $actor->persona->value,
            'company' => $actor->companyId === null ? null : [
                'id' => $actor->companyId,
                'name' => $actor->label,
                'sides' => array_map(fn (Persona $side): string => $side->value, $actor->sides !== [] ? $actor->sides : [$actor->persona]),
            ],
            'capabilities' => $this->policy->capabilities($actor, $this->catalog->namesFor($actor->persona)),
            'personaSwitcherEnabled' => $this->personaSwitcherEnabled,
        ];
    }
}

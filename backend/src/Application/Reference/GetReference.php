<?php

declare(strict_types=1);

namespace Exchange\Application\Reference;

use Exchange\Domain\Access\Actor;
use Exchange\Domain\Access\Persona;

/**
 * A filter list for an actor. A buyer or seller sees only their own company, never the other side's companies,
 * managers or the exchange's priority classes.
 */
final class GetReference
{
    public const array NAMES = [
        'ssp-companies', 'dsp-companies', 'ssp-integration-types', 'dsp-integration-types', 'managers',
        'countries', 'device-types', 'country-groups', 'company-statuses', 'company-potentials',
    ];

    public function __construct(private readonly ReferenceData $data) {}

    /**
     * @return array<int|string, mixed>
     *
     * @throws UnknownReference
     * @throws ReferenceNotAvailable
     */
    public function handle(Actor $actor, string $name): array
    {
        if (! in_array($name, self::NAMES, true)) {
            throw UnknownReference::named($name);
        }

        return match ($name) {
            'ssp-companies' => $this->companies($actor, Persona::Seller),
            'dsp-companies' => $this->companies($actor, Persona::Buyer),
            'ssp-integration-types' => $this->ownSideOnly($actor, $name, Persona::Seller, fn (): array => $this->data->integrationTypes(Persona::Seller)),
            'dsp-integration-types' => $this->ownSideOnly($actor, $name, Persona::Buyer, fn (): array => $this->data->integrationTypes(Persona::Buyer)),
            'managers' => $this->exchangeOnly($actor, $name, fn (): array => $this->data->managers()),
            'company-potentials' => $this->exchangeOnly($actor, $name, fn (): array => $this->data->companyPotentials()),
            'countries' => $this->data->countries(),
            'device-types' => $this->data->deviceTypes(),
            'country-groups' => $this->data->countryGroups(),
            'company-statuses' => $this->data->companyStatuses(),
        };
    }

    /**
     * @return array<string, mixed>
     */
    private function companies(Actor $actor, Persona $side): array
    {
        if ($actor->isExchange()) {
            return $this->data->companies($side);
        }

        // Own company on the own side; the other side has no companies for this actor.
        $page = $this->data->companies($side, $actor->persona === $side ? $actor->companyId : 0);

        // Explicit projection: no manager ids, potential or status of the exchange.
        $page['data'] = array_map(
            static fn (array $company): array => array_intersect_key($company, array_flip(['id', 'name', 'fullName'])),
            $page['data'] ?? [],
        );

        return $page;
    }

    /**
     * @param  callable(): array<int|string, mixed>  $list
     * @return array<int|string, mixed>
     */
    private function ownSideOnly(Actor $actor, string $name, Persona $side, callable $list): array
    {
        if (! $actor->isExchange() && $actor->persona !== $side) {
            throw ReferenceNotAvailable::forPersona($name, $actor->persona->value);
        }

        return $list();
    }

    /**
     * @param  callable(): array<int|string, mixed>  $list
     * @return array<int|string, mixed>
     */
    private function exchangeOnly(Actor $actor, string $name, callable $list): array
    {
        if (! $actor->isExchange()) {
            throw ReferenceNotAvailable::forPersona($name, $actor->persona->value);
        }

        return $list();
    }
}

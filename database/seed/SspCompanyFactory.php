<?php

namespace Database\Factories;

use App\Enums\CompanyPotential;
use App\Enums\CompanyStatus;
use App\Models\SspCompany;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SspCompany>
 */
class SspCompanyFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->unique()->company().' Media',
            'account_manager_id' => null,
            'manager_id' => null,
            'potential' => fake()->randomElement(CompanyPotential::cases()),
            'status' => CompanyStatus::Active,
            'country' => fake()->randomElement(['USA', 'GBR', 'DEU', 'FRA', 'UKR', 'SGP']),
            'integration_date' => fake()->dateTimeBetween('-2 years', '-6 months'),
            'date_lost' => null,
        ];
    }

    public function lost(): static
    {
        return $this->state(fn (): array => [
            'status' => CompanyStatus::Lost,
            'date_lost' => fake()->dateTimeBetween('-3 months', '-1 week'),
        ]);
    }
}

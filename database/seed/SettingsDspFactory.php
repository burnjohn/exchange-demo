<?php

namespace Database\Factories;

use Exchange\Infrastructure\Persistence\Models\DspCompany;
use Exchange\Infrastructure\Persistence\Models\SettingsDsp;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SettingsDsp>
 */
class SettingsDspFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'keyname' => fake()->unique()->slug(2),
            'company_name' => fn (): string => DspCompany::factory()->create()->name,
            'region' => fake()->randomElement(['US_EAST', 'US_WEST', 'EU', 'APAC']),
            'revenue_share' => 0,
            'use_vast' => false,
            'use_prebid' => false,
            'traffic_quality_settings' => null,
        ];
    }

    public function forCompany(DspCompany $company): static
    {
        return $this->state(fn (): array => ['company_name' => $company->name]);
    }

    public function revenueShare(int $percent): static
    {
        return $this->state(fn (): array => ['revenue_share' => $percent]);
    }

    public function prebid(): static
    {
        return $this->state(fn (): array => ['use_prebid' => true]);
    }
}

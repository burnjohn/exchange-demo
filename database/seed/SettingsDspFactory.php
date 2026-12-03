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
            'account_id' => fn (): int => DspCompany::factory()->create()->id,
            'region' => fake()->randomElement(['US_EAST', 'US_WEST', 'EU', 'APAC']),
            'revenue_share' => 0,
            'use_vast' => false,
            'use_prebid' => false,
            'traffic_quality_settings' => null,
        ];
    }

    public function forCompany(DspCompany $company): static
    {
        return $this->state(fn (): array => ['account_id' => $company->id]);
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

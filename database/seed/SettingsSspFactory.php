<?php

namespace Database\Factories;

use Exchange\Infrastructure\Persistence\Models\SettingsSsp;
use Exchange\Infrastructure\Persistence\Models\SspCompany;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SettingsSsp>
 */
class SettingsSspFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'statname' => fake()->unique()->slug(2),
            'account_id' => fn (): int => SspCompany::factory()->create()->id,
            'region' => fake()->randomElement(['US_EAST', 'US_WEST', 'EU', 'APAC']),
            'vast' => false,
            'prebid' => false,
            'pow' => false,
            'nimbus' => false,
            'getpublica' => false,
            'scanned_by_human' => false,
        ];
    }

    public function forCompany(SspCompany $company): static
    {
        return $this->state(fn (): array => ['account_id' => $company->id]);
    }

    public function prebid(): static
    {
        return $this->state(fn (): array => ['prebid' => true]);
    }

    public function vast(): static
    {
        return $this->state(fn (): array => ['vast' => true]);
    }
}

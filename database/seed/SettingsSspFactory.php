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
            'company_name' => fn (): string => SspCompany::factory()->create()->name,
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
        return $this->state(fn (): array => ['company_name' => $company->name]);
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

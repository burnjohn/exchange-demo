<?php

namespace Database\Factories;

use Exchange\Infrastructure\Persistence\Enums\UserRole;
use Exchange\Infrastructure\Persistence\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'role' => UserRole::AccountManager,
        ];
    }

    public function accountManager(): static
    {
        return $this->state(fn (): array => ['role' => UserRole::AccountManager]);
    }

    public function bizdev(): static
    {
        return $this->state(fn (): array => ['role' => UserRole::BizdevManager]);
    }
}

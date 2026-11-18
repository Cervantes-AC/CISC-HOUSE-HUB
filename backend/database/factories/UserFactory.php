<?php

namespace Database\Factories;

use App\Enums\UserRole;
use App\Models\House;
use App\Models\User;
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
            'email' => fake()->unique()->safeEmail(),
            'password_hash' => 'password',
            'full_name' => fake()->name(),
            'role' => UserRole::Student,
            'officer_house_id' => null,
            'is_active' => true,
            'failed_logins' => 0,
            'last_login_at' => null,
        ];
    }

    public function admin(): static
    {
        return $this->state(fn () => ['role' => UserRole::Admin]);
    }

    public function student(): static
    {
        return $this->state(fn () => ['role' => UserRole::Student]);
    }

    public function faculty(): static
    {
        return $this->state(fn () => ['role' => UserRole::Faculty]);
    }

    /** House officers must carry an officer_house_id (constraints.md §4.13). */
    public function houseOfficer(): static
    {
        return $this->state(fn () => [
            'role' => UserRole::HouseOfficer,
            'officer_house_id' => House::factory(),
        ]);
    }

    public function inactive(): static
    {
        return $this->state(fn () => ['is_active' => false]);
    }
}

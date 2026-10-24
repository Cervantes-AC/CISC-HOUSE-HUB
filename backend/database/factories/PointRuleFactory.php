<?php

namespace Database\Factories;

use App\Models\PointRule;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<PointRule>
 */
class PointRuleFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => rtrim(fake()->unique()->sentence(3), '.'),
            'description' => fake()->optional()->sentence(10),
            'points' => fake()->randomElement([5, 10, 15, 20, 25, 50]),
            'is_active' => true,
            'created_by' => User::query()->where('role', 'admin')->value('id'),
        ];
    }

    /** A retired rule: awards must no longer reference it. */
    public function inactive(): static
    {
        return $this->state(fn () => ['is_active' => false]);
    }
}

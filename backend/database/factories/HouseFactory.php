<?php

namespace Database\Factories;

use App\Models\House;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<House>
 */
class HouseFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->unique()->word(),
            'color_hex' => '#'.strtolower(fake()->regexify('[0-9A-F]{6}')),
            'motto' => fake()->sentence(4),
            'description' => fake()->paragraph(),
        ];
    }
}

<?php

namespace Database\Factories;

use App\Models\Announcement;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Announcement>
 */
class AnnouncementFactory extends Factory
{
    protected $model = Announcement::class;

    public function definition(): array
    {
        return [
            'title' => fake()->sentence(4),
            'body' => fake()->paragraphs(2, true),
            'house_id' => null, // general (all-house) announcement
            'is_pinned' => false,
            'author_id' => User::factory()->admin(),
            'published_at' => null, // draft by default
            'expires_at' => null,
        ];
    }

    /** Already published and live. */
    public function published(): static
    {
        return $this->state(fn () => ['published_at' => now()->subMinutes(5)]);
    }

    /** Published then archived — expires_at in the past. */
    public function archived(): static
    {
        return $this->state(fn () => [
            'published_at' => now()->subDays(3),
            'expires_at' => now()->subMinute(),
        ]);
    }

    public function forHouse(int $houseId): static
    {
        return $this->state(fn () => ['house_id' => $houseId]);
    }

    public function pinned(): static
    {
        return $this->state(fn () => ['is_pinned' => true]);
    }
}

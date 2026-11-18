<?php

namespace Database\Factories;

use App\Enums\NotificationType;
use App\Models\Notification;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Notification>
 */
class NotificationFactory extends Factory
{
    protected $model = Notification::class;

    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'type' => NotificationType::System,
            'title' => fake()->sentence(3),
            'body' => fake()->sentence(8),
            'announcement_id' => null,
            'event_id' => null,
            'scheduled_for' => now(),
            'read_at' => null,
        ];
    }

    public function of(User $user): static
    {
        return $this->state(fn () => ['user_id' => $user->id]);
    }

    public function read(): static
    {
        return $this->state(fn () => ['read_at' => now()]);
    }

    public function announcement(string $title = 'Announced'): static
    {
        return $this->state(fn () => [
            'type' => NotificationType::Announcement,
            'title' => $title,
        ]);
    }
}

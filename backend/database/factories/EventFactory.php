<?php

namespace Database\Factories;

use App\Enums\EventStatus;
use App\Models\Event;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Event>
 */
class EventFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $startsAt = fake()->dateTimeBetween('+1 day', '+1 week');
        $endsAt = (clone $startsAt)->modify('+3 hours');

        return [
            'title' => rtrim(fake()->sentence(4), '.'),
            'description' => fake()->optional()->sentence(12),
            'venue_name' => fake()->streetName().' Gym',
            'venue_latitude' => null,
            'venue_longitude' => null,
            'geofence_radius_m' => null,
            'max_gps_accuracy_m' => 50,
            'starts_at' => $startsAt,
            'ends_at' => $endsAt,
            'checkin_opens_at' => null,
            'checkin_closes_at' => null,
            'status' => EventStatus::Draft,
            'qr_secret' => bin2hex(random_bytes(32)),
            'qr_rotation_secs' => 30,
            'created_by' => User::query()->where('role', 'admin')->value('id'),
        ];
    }

    /** A published, currently-ongoing event with a geofenced venue. */
    public function ongoingWithGeofence(float $lat = 10.3157, float $lon = 123.8854): static
    {
        return $this->state(fn () => [
            'status' => EventStatus::Ongoing,
            'starts_at' => now()->subHour(),
            'ends_at' => now()->addHour(),
            'venue_latitude' => $lat,
            'venue_longitude' => $lon,
            'geofence_radius_m' => 100,
            'max_gps_accuracy_m' => 50,
        ]);
    }
}

<?php

namespace Database\Factories;

use App\Enums\AttendanceMethod;
use App\Models\Attendance;
use App\Models\Event;
use App\Models\House;
use App\Models\Student;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Attendance>
 */
class AttendanceFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'event_id' => Event::factory(),
            'student_id' => Student::factory(),
            'house_id' => House::factory(),
            'method' => AttendanceMethod::QrGeofence,
            'checked_in_at' => now(),
            'distance_m' => 10.5,
            'gps_accuracy_m' => 8.0,
            'recorded_by' => null,
            'manual_reason' => null,
        ];
    }

    public function manual(): static
    {
        return $this->state(fn () => [
            'method' => AttendanceMethod::Manual,
            'distance_m' => null,
            'gps_accuracy_m' => null,
            'recorded_by' => User::query()->where('role', 'admin')->value('id'),
            'manual_reason' => 'Recorded by officer',
        ]);
    }
}

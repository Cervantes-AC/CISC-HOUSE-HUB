<?php

namespace Database\Seeders;

use App\Enums\EventStatus;
use App\Enums\UserRole;
use App\Models\Event;
use App\Models\House;
use App\Models\HouseAssignment;
use App\Models\Student;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/**
 * Development-only demo data for trying the mobile app: one student in the
 * Java house plus three events. Safe to re-run; it refreshes the event dates.
 */
class DemoMobileSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::where('role', UserRole::Admin->value)->firstOrFail();
        $house = House::where('name', 'Java')->firstOrFail();

        $user = User::whereRaw('lower(email) = ?', ['student@cischouse.test'])->first()
            ?? User::create([
                'email' => 'student@cischouse.test',
                'password_hash' => Hash::make('password'),
                'full_name' => 'Demo Student',
                'role' => UserRole::Student,
                'is_active' => true,
            ]);
        // A house officer for trying the "Show QR" screen (officers need a house).
        User::whereRaw('lower(email) = ?', ['officer@cischouse.test'])->first()
            ?? User::create([
                'email' => 'officer@cischouse.test',
                'password_hash' => Hash::make('password'),
                'full_name' => 'Demo Officer',
                'role' => UserRole::HouseOfficer,
                'officer_house_id' => $house->id,
                'is_active' => true,
            ]);
        $student = Student::where('user_id', $user->id)->first()
            ?? Student::factory()->create([
                'user_id' => $user->id,
                'student_number' => '20260001',
                'first_name' => 'Demo',
                'middle_name' => null,
                'last_name' => 'Student',
                'course' => 'BSIT',
                'year_level' => 3,
            ]);

        $hasHouse = HouseAssignment::where('student_id', $student->id)
            ->whereNull('ended_at')
            ->exists();

        if (! $hasHouse) {
            HouseAssignment::create([
                'student_id' => $student->id,
                'house_id' => $house->id,
                'assigned_by' => $admin->id,
                'assigned_at' => now(),
            ]);
        }

        // Times are UTC: 06:00 UTC is 2:00 PM in Manila.
        $events = [
            ['Welcome Fair', 'Main Gym', EventStatus::Ongoing, now()->subHour(), now()->addHours(3)],
            ['Test', 'Main Gym', EventStatus::Ongoing, now()->subHour(), now()->addHours(5)],
            ['House Orientation', 'Covered Court', EventStatus::Scheduled, now()->addDays(2)->setTime(6, 0), now()->addDays(2)->setTime(9, 0)],
            ['Inter-House Quiz Bee', 'Room 201', EventStatus::Scheduled, now()->addDays(5)->setTime(6, 0), now()->addDays(5)->setTime(9, 0)],
        ];

        foreach ($events as [$title, $venue, $status, $starts, $ends]) {
            $event = Event::where('title', $title)->first();

            if ($event) {
                $event->forceFill(['status' => $status, 'starts_at' => $starts, 'ends_at' => $ends])->save();
            } else {
                $event = Event::factory()->create([
                    'title' => $title,
                    'description' => 'Demo event for testing the mobile app.',
                    'venue_name' => $venue,
                    'status' => $status,
                    'starts_at' => $starts,
                    'ends_at' => $ends,
                    'created_by' => $admin->id,
                ]);
            }

            $event->houses()->sync(House::pluck('id')->all());
        }

        $this->command?->info('Demo student: student@cischouse.test / password (house: Java)');
    }
}

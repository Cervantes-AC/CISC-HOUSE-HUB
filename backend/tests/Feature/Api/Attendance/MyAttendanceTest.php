<?php

namespace Tests\Feature\Api\Attendance;

use App\Models\Attendance;
use App\Models\Event;
use App\Models\House;
use App\Models\HouseAssignment;
use App\Models\Student;
use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** A student can list their own attendance, newest first, with the event it belongs to. */
class MyAttendanceTest extends TestCase
{
    private function studentWithHouse(): array
    {
        $admin = User::factory()->admin()->create();
        $house = House::factory()->create();
        $user = User::factory()->create();
        $student = Student::factory()->create(['user_id' => $user->id]);
        HouseAssignment::create([
            'student_id' => $student->id, 'house_id' => $house->id, 'assigned_by' => $admin->id,
            'assigned_at' => now()->subDays(5), 'ended_at' => null,
        ]);

        return [$user, $student, $house, $admin];
    }

    private function attend(Student $student, House $house, User $admin, string $title, $when): Attendance
    {
        $event = Event::factory()->create(['title' => $title, 'created_by' => $admin->id, 'status' => 'completed']);

        return Attendance::factory()->create([
            'event_id' => $event->id, 'student_id' => $student->id, 'house_id' => $house->id,
            'method' => 'manual', 'recorded_by' => $admin->id, 'manual_reason' => 'test', 'checked_in_at' => $when,
        ]);
    }

    public function test_a_student_sees_only_their_own_attendance_newest_first_with_the_event(): void
    {
        [$user, $student, $house, $admin] = $this->studentWithHouse();
        [, $other] = $this->studentWithHouse();
        $this->attend($student, $house, $admin, 'Older event', now()->subDays(3));
        $this->attend($student, $house, $admin, 'Newer event', now()->subDay());
        $this->attend($other, $house, $admin, 'Someone else', now());

        Sanctum::actingAs($user);
        $rows = $this->getJson('/api/v1/attendance/mine')->assertOk()->json('data');

        $this->assertSame(['Newer event', 'Older event'], array_column(array_column($rows, 'event'), 'title'));
        $this->assertSame('manual', $rows[0]['method']);
    }

    public function test_it_is_paged_like_the_other_lists(): void
    {
        [$user, $student, $house, $admin] = $this->studentWithHouse();
        foreach (range(1, 3) as $i) {
            $this->attend($student, $house, $admin, "Event {$i}", now()->subDays($i));
        }

        Sanctum::actingAs($user);
        $this->getJson('/api/v1/attendance/mine?limit=2&page=2')->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('meta.total', 3)->assertJsonPath('meta.total_pages', 2);
    }

    public function test_only_students_have_attendance_to_list(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $this->getJson('/api/v1/attendance/mine')->assertForbidden();

        Sanctum::actingAs(User::factory()->houseOfficer()->create());
        $this->getJson('/api/v1/attendance/mine')->assertForbidden();
    }

    public function test_a_student_without_a_record_gets_an_empty_list(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->getJson('/api/v1/attendance/mine')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_it_needs_a_signed_in_user(): void
    {
        $this->getJson('/api/v1/attendance/mine')->assertUnauthorized();
    }
}

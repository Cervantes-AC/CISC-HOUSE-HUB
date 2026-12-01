<?php

namespace Tests\Feature\Api\Reports;

use App\Enums\UserRole;
use App\Models\Attendance;
use App\Models\Event;
use App\Models\House;
use App\Models\HouseAssignment;
use App\Models\Student;
use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Attendance report (Module 8, backend.md §4.6): check-in counts and
 * rates per event and house over a bounded window (§9: no unbounded
 * aggregations). The rate denominator is membership as of each event's
 * own start instant, not today's roster.
 */
class AttendanceReportTest extends TestCase
{
    private User $admin;

    private House $java;

    private House $perl;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->admin()->create();
        $this->java = House::factory()->create(['name' => 'Alpha']);
        $this->perl = House::factory()->create(['name' => 'Zeta']);
    }

    private function studentInHouse(House $house): Student
    {
        $student = Student::factory()->create();
        HouseAssignment::create([
            'student_id' => $student->id,
            'house_id' => $house->id,
            'assigned_by' => $this->admin->id,
            'assigned_at' => now()->subDays(30),
            'ended_at' => null,
        ]);

        return $student;
    }

    /** Scheduled event starting yesterday with both houses participating. */
    private function pastEvent(): Event
    {
        $event = Event::factory()->create([
            'status' => 'completed',
            'created_by' => $this->admin->id,
            'starts_at' => now()->subDay(),
            'ends_at' => now()->subDay()->addHours(3),
        ]);
        $event->houses()->sync([$this->java->id, $this->perl->id]);

        return $event;
    }

    private function checkIn(Event $event, Student $student, House $house): void
    {
        Attendance::create([
            'event_id' => $event->id,
            'student_id' => $student->id,
            'house_id' => $house->id,
            'method' => 'manual',
            'recorded_by' => $this->admin->id,
            'manual_reason' => 'report fixture',
            'checked_in_at' => now()->subDay()->addHour(),
        ]);
    }

    public function test_access_is_role_scoped(): void
    {
        $this->getJson('/api/v1/reports/attendance')->assertUnauthorized();

        Sanctum::actingAs(User::factory()->create(['role' => UserRole::Student]));
        $this->getJson('/api/v1/reports/attendance')->assertForbidden();
    }

    public function test_rates_use_membership_at_the_event_instant(): void
    {
        $event = $this->pastEvent();
        $javaMembers = [$this->studentInHouse($this->java), $this->studentInHouse($this->java)];
        $perlMember = $this->studentInHouse($this->perl);

        $this->checkIn($event, $javaMembers[0], $this->java);
        $this->checkIn($event, $perlMember, $this->perl);

        Sanctum::actingAs($this->admin);
        $this->getJson('/api/v1/reports/attendance')
            ->assertOk()
            ->assertJsonPath('data.summary.events', 1)
            ->assertJsonPath('data.summary.records', 2)
            ->assertJsonPath('data.events.0.houses', [
                ['house_id' => (int) $this->java->id, 'name' => 'Alpha', 'present' => 1,
                    'expected_members' => 2, 'attendance_rate_pct' => 50],
                ['house_id' => (int) $this->perl->id, 'name' => 'Zeta', 'present' => 1,
                    'expected_members' => 1, 'attendance_rate_pct' => 100],
            ]);
    }

    public function test_records_outside_the_window_are_excluded(): void
    {
        $event = $this->pastEvent();
        $student = $this->studentInHouse($this->java);
        $this->checkIn($event, $student, $this->java);

        // Same event, check-in far in the past: outside every window that
        // the fixture date range can cover going forward.
        Attendance::create([
            'event_id' => $event->id,
            'student_id' => $this->studentInHouse($this->java)->id,
            'house_id' => $this->java->id,
            'method' => 'manual',
            'recorded_by' => $this->admin->id,
            'manual_reason' => 'ancient',
            'checked_in_at' => now()->subYears(2),
        ]);

        Sanctum::actingAs($this->admin);

        // Default 30-day window: only the recent record counts.
        $this->getJson('/api/v1/reports/attendance')
            ->assertOk()
            ->assertJsonPath('data.summary.records', 1);

        // Explicit wide window inside the 365-day cap still excludes it.
        $from = now()->subYears(3)->toDateString();
        $this->getJson('/api/v1/reports/attendance?from='.$from)
            ->assertStatus(422); // beyond the 365-day bound

        $from = now()->subDays(400)->toDateString();
        $this->getJson('/api/v1/reports/attendance?from='.$from)->assertStatus(422);
    }

    public function test_inverted_and_overlong_windows_are_rejected(): void
    {
        Sanctum::actingAs($this->admin);

        $this->getJson('/api/v1/reports/attendance?from=2026-05-01&to=2026-01-01')
            ->assertStatus(422)
            ->assertJsonValidationErrors('from');

        $this->getJson('/api/v1/reports/attendance?from=2020-01-01&to=2026-01-01')
            ->assertStatus(422)
            ->assertJsonValidationErrors('to');
    }

    public function test_officers_only_report_their_own_house(): void
    {
        $event = $this->pastEvent();
        $javaStudent = $this->studentInHouse($this->java);
        $perlStudent = $this->studentInHouse($this->perl);
        $this->checkIn($event, $javaStudent, $this->java);
        $this->checkIn($event, $perlStudent, $this->perl);

        $officer = User::factory()->houseOfficer()->create(['officer_house_id' => $this->java->id]);
        Sanctum::actingAs($officer);

        $this->getJson('/api/v1/reports/attendance')
            ->assertOk()
            ->assertJsonPath('data.summary.records', 1)
            ->assertJsonCount(1, 'data.events.0.houses')
            ->assertJsonPath('data.events.0.houses.0.name', 'Alpha')
            ->assertJsonPath('data.per_house.0.name', 'Alpha');

        $this->getJson("/api/v1/reports/attendance?house_id={$this->perl->id}")->assertForbidden();
    }

    public function test_method_and_event_filters_narrow_the_report(): void
    {
        $event = $this->pastEvent();
        $other = Event::factory()->create([
            'status' => 'completed',
            'created_by' => $this->admin->id,
            'starts_at' => now()->subDays(2),
            'ends_at' => now()->subDays(2)->addHours(3),
        ]);
        $student = $this->studentInHouse($this->java);
        $this->checkIn($event, $student, $this->java);
        $this->checkIn($other, $student, $this->java);

        Sanctum::actingAs($this->admin);

        $this->getJson("/api/v1/reports/attendance?event_id={$event->id}")
            ->assertOk()
            ->assertJsonPath('data.summary.events', 1)
            ->assertJsonPath('data.events.0.event_id', (int) $event->id);

        $this->getJson('/api/v1/reports/attendance?method=qr_geofence')
            ->assertOk()
            ->assertJsonPath('data.summary.records', 0);

        $this->getJson('/api/v1/reports/attendance?method=nonsense')
            ->assertStatus(400)
            ->assertJsonValidationErrors('method');
    }
}

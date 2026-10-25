<?php

namespace Tests\Feature\Api\Attendance;

use App\Enums\UserRole;
use App\Models\Attendance;
use App\Models\AuditLog;
use App\Models\Event;
use App\Models\House;
use App\Models\HouseAssignment;
use App\Models\Student;
use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Manual attendance recording, role-scoped listing, summaries and audited
 * corrections (Module 4). The student's house is always derived
 * server-side; officers stay inside their own house; every removal keeps an
 * audit trail with the prior values.
 */
class AttendanceManualTest extends TestCase
{
    private User $admin;

    private House $java;

    private House $python;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->admin()->create();
        $this->java = House::factory()->create();
        $this->python = House::factory()->create();
    }

    private function studentInHouse(House $house): Student
    {
        $student = Student::factory()->create();
        HouseAssignment::create([
            'student_id' => $student->id,
            'house_id' => $house->id,
            'assigned_by' => $this->admin->id,
            'assigned_at' => now()->subDays(3),
            'ended_at' => null,
        ]);

        return $student;
    }

    /** Scheduled event with both houses participating. */
    private function event(): Event
    {
        $event = Event::factory()->create([
            'status' => 'scheduled',
            'starts_at' => now()->subHour(),
            'ends_at' => now()->addHour(),
            'created_by' => $this->admin->id,
        ]);
        $event->houses()->sync([$this->java->id, $this->python->id]);

        return $event;
    }

    public function test_officer_of_a_participating_house_records_manually_with_audit(): void
    {
        $officer = User::factory()->houseOfficer()->create(['officer_house_id' => $this->java->id]);
        $student = $this->studentInHouse($this->java);
        $event = $this->event();

        Sanctum::actingAs($officer);
        $this->postJson("/api/v1/events/{$event->id}/attendance", [
            'student_id' => $student->id,
            'reason' => 'QR scanner offline',
        ])->assertCreated()
            ->assertJsonPath('data.method', 'manual')
            ->assertJsonPath('data.house_id', $this->java->id)
            ->assertJsonPath('data.recorded_by', $officer->id);

        $audit = AuditLog::where('action', 'attendance.manual')->first();
        $this->assertNotNull($audit);
        $this->assertSame((int) $officer->id, $audit->actor_user_id);
        $this->assertSame('QR scanner offline', $audit->new_values['reason']);
    }

    public function test_manual_record_requires_a_reason(): void
    {
        $event = $this->event();
        $student = $this->studentInHouse($this->java);

        Sanctum::actingAs($this->admin);
        $this->postJson("/api/v1/events/{$event->id}/attendance", [
            'student_id' => $student->id,
        ])->assertStatus(422)->assertJsonValidationErrors(['reason']);
    }

    public function test_students_and_faculty_cannot_record_manually(): void
    {
        $event = $this->event();
        $student = $this->studentInHouse($this->java);

        foreach ([
            User::factory()->create(['role' => UserRole::Student]),
            User::factory()->faculty()->create(),
        ] as $actor) {
            Sanctum::actingAs($actor);
            $this->postJson("/api/v1/events/{$event->id}/attendance", [
                'student_id' => $student->id,
                'reason' => 'nope',
            ])->assertForbidden();
        }
    }

    public function test_officer_cannot_record_for_another_house(): void
    {
        $pythonOfficer = User::factory()->houseOfficer()->create(['officer_house_id' => $this->python->id]);
        $javaStudent = $this->studentInHouse($this->java);
        $event = $this->event();

        Sanctum::actingAs($pythonOfficer);
        $this->postJson("/api/v1/events/{$event->id}/attendance", [
            'student_id' => $javaStudent->id,
            'reason' => 'cross-house attempt',
        ])->assertStatus(422)->assertJsonValidationErrors(['student_id']);

        $this->assertSame(0, Attendance::count());
    }

    public function test_officer_of_a_non_participating_house_is_denied(): void
    {
        // D-15 (finding A-6): AttendancePolicy::record previously ignored the
        // event and let every officer record against any event. An officer whose
        // house does not participate (and who did not create the event) is now
        // refused at the authorization layer — before validation — with a 403.
        $outside = House::factory()->create();
        $outsideOfficer = User::factory()->houseOfficer()->create(['officer_house_id' => $outside->id]);
        $javaStudent = $this->studentInHouse($this->java);
        $event = $this->event();

        Sanctum::actingAs($outsideOfficer);
        $this->postJson("/api/v1/events/{$event->id}/attendance", [
            'student_id' => $javaStudent->id,
            'reason' => 'cross-house privilege check',
        ])->assertForbidden();

        $this->assertSame(0, Attendance::count());
    }

    public function test_duplicate_attendance_is_rejected(): void
    {
        $event = $this->event();
        $student = $this->studentInHouse($this->java);

        Sanctum::actingAs($this->admin);
        $this->postJson("/api/v1/events/{$event->id}/attendance", [
            'student_id' => $student->id,
            'reason' => 'first',
        ])->assertCreated();

        $this->postJson("/api/v1/events/{$event->id}/attendance", [
            'student_id' => $student->id,
            'reason' => 'second attempt',
        ])->assertStatus(409);

        $this->assertSame(1, Attendance::count());
    }

    public function test_unassigned_or_foreign_house_student_cannot_be_recorded(): void
    {
        $event = $this->event();
        $noHouse = Student::factory()->create();
        $outside = House::factory()->create();
        $outsider = $this->studentInHouse($outside);

        Sanctum::actingAs($this->admin);
        $this->postJson("/api/v1/events/{$event->id}/attendance", [
            'student_id' => $noHouse->id,
            'reason' => 'should fail',
        ])->assertStatus(422);

        $this->postJson("/api/v1/events/{$event->id}/attendance", [
            'student_id' => $outsider->id,
            'reason' => 'should fail',
        ])->assertStatus(422);

        $this->assertSame(0, Attendance::count());
    }

    public function test_listing_is_role_scoped(): void
    {
        $event = $this->event();
        $javaStudent = $this->studentInHouse($this->java);
        $pythonStudent = $this->studentInHouse($this->python);

        Attendance::create([
            'event_id' => $event->id, 'student_id' => $javaStudent->id, 'house_id' => $this->java->id,
            'method' => 'manual', 'recorded_by' => $this->admin->id, 'manual_reason' => 'fixture',
        ]);
        Attendance::create([
            'event_id' => $event->id, 'student_id' => $pythonStudent->id, 'house_id' => $this->python->id,
            'method' => 'manual', 'recorded_by' => $this->admin->id, 'manual_reason' => 'fixture',
        ]);

        Sanctum::actingAs($this->admin);
        $this->getJson("/api/v1/events/{$event->id}/attendance")->assertOk()->assertJsonPath('meta.total', 2);

        Sanctum::actingAs(User::factory()->houseOfficer()->create(['officer_house_id' => $this->java->id]));
        $this->getJson("/api/v1/events/{$event->id}/attendance")->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.house_id', $this->java->id);

        // A student account linked to the Java student sees only their own row.
        $linkedUser = User::factory()->create([
            'role' => UserRole::Student,
        ]);
        $javaStudent->update(['user_id' => $linkedUser->id]);
        Sanctum::actingAs($linkedUser);
        $this->getJson("/api/v1/events/{$event->id}/attendance")->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.student_id', $javaStudent->id);

        Sanctum::actingAs($this->admin);
        $this->getJson("/api/v1/events/{$event->id}/attendance/summary")
            ->assertOk()
            ->assertJsonPath('data.total', 2)
            ->assertJsonCount(2, 'data.by_house');
    }

    public function test_corrections_are_admin_or_own_house_officer_and_are_audited(): void
    {
        $event = $this->event();
        $student = $this->studentInHouse($this->java);

        Sanctum::actingAs($this->admin);
        $this->postJson("/api/v1/events/{$event->id}/attendance", [
            'student_id' => $student->id,
            'reason' => 'initial record',
        ])->assertCreated();
        $attendance = Attendance::firstWhere('event_id', $event->id);

        // Officer of another house may not correct it.
        Sanctum::actingAs(User::factory()->houseOfficer()->create(['officer_house_id' => $this->python->id]));
        $this->deleteJson("/api/v1/attendance/{$attendance->id}", ['reason' => 'wrong'])->assertForbidden();

        // Own-house officer may, and the removal is audited with old values.
        $javaOfficer = User::factory()->houseOfficer()->create(['officer_house_id' => $this->java->id]);
        Sanctum::actingAs($javaOfficer);
        $this->deleteJson("/api/v1/attendance/{$attendance->id}", ['reason' => 'student was absent'])
            ->assertNoContent();

        $this->assertSame(0, Attendance::count());
        $audit = AuditLog::where('action', 'attendance.delete')->first();
        $this->assertNotNull($audit);
        $this->assertSame((int) $javaOfficer->id, $audit->actor_user_id);
        $this->assertSame((int) $student->id, $audit->old_values['student_id']);
        $this->assertSame('student was absent', $audit->new_values['reason']);
    }
}

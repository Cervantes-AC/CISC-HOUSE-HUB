<?php

namespace Tests\Feature\Api\Attendance;

use App\Enums\AttemptResult;
use App\Enums\RejectReason;
use App\Enums\UserRole;
use App\Models\Attendance;
use App\Models\AttendanceAttempt;
use App\Models\AuditLog;
use App\Models\Event;
use App\Models\House;
use App\Models\HouseAssignment;
use App\Models\Student;
use App\Models\User;
use App\Services\QrTokenService;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Server-validated QR + geofence check-in (the project's enabling
 * technology, constraints.md AC-4). Covers the backend.md §10 QR matrix:
 * expired, malformed, reused, and unauthorized submissions — each rejected
 * attempt must be traceable in attendance_attempts, while an accepted
 * check-in commits attendance + attempt + audit atomically.
 */
class QrCheckInTest extends TestCase
{
    private QrTokenService $qr;

    private House $java;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->qr = app(QrTokenService::class);
        $this->admin = User::factory()->admin()->create();
        $this->java = House::factory()->create();
    }

    /** Ongoing, geofenced event covering now, with the given houses. */
    private function openEvent(?array $houseIds = null): Event
    {
        $event = Event::factory()->ongoingWithGeofence()->create();
        $event->houses()->sync($houseIds ?? [$this->java->id]);

        return $event;
    }

    private function studentUserInHouse(House $house): array
    {
        $user = User::factory()->create(['role' => UserRole::Student]);
        $student = Student::factory()->create(['user_id' => $user->id]);
        HouseAssignment::create([
            'student_id' => $student->id,
            'house_id' => $house->id,
            'assigned_by' => $this->admin->id,
            'assigned_at' => now()->subDays(2),
            'ended_at' => null,
        ]);

        return [$user, $student];
    }

    private function tokenForWindow(Event $event, int $back = 0): string
    {
        $window = $this->qr->windowFor(now()->getTimestamp(), $event->qr_rotation_secs) - $back;

        return $this->qr->tokenFor($event, $window);
    }

    private function payload(Event $event, string $token, array $overrides = []): array
    {
        return array_merge([
            'event_id' => $event->id,
            'token' => $token,
            'latitude' => 10.3157,
            'longitude' => 123.8854,
            'gps_accuracy' => 10,
        ], $overrides);
    }

    public function test_valid_check_in_commits_attendance_attempt_and_audit_together(): void
    {
        $event = $this->openEvent();
        [$user] = $this->studentUserInHouse($this->java);

        Sanctum::actingAs($user);
        $this->postJson('/api/v1/attendance/verify', $this->payload($event, $this->tokenForWindow($event)))
            ->assertCreated()
            ->assertJsonPath('data.method', 'qr_geofence');

        $attendance = Attendance::firstWhere('event_id', $event->id);
        $this->assertNotNull($attendance);
        $this->assertSame((int) $this->java->id, (int) $attendance->house_id); // derived server-side
        $this->assertLessThan(1.0, (float) $attendance->distance_m);

        $attempt = AttendanceAttempt::where('event_id', $event->id)->first();
        $this->assertSame(AttemptResult::Accepted, $attempt->result);
        $this->assertNull($attempt->reject_reason);

        $audit = AuditLog::where('action', 'attendance.checkin')->first();
        $this->assertNotNull($audit);
        $this->assertSame((int) $attendance->id, $audit->entity_id);
        $this->assertSame('qr_geofence', $audit->new_values['method']);
    }

    public function test_expired_token_is_rejected_and_traced(): void
    {
        $event = $this->openEvent();
        [$user] = $this->studentUserInHouse($this->java);

        Sanctum::actingAs($user);
        // Four rotations old: outside the one-window acceptance skew, inside
        // the look-back → "expired", not "invalid".
        $this->postJson('/api/v1/attendance/verify', $this->payload($event, $this->tokenForWindow($event, 4)))
            ->assertStatus(422);

        $this->assertSame(0, Attendance::count());
        $this->assertSame(0, AuditLog::where('action', 'attendance.checkin')->count());

        $attempt = AttendanceAttempt::firstWhere('event_id', $event->id);
        $this->assertSame(AttemptResult::Rejected, $attempt->result);
        $this->assertSame(RejectReason::ExpiredQr, $attempt->reject_reason);
    }

    public function test_malformed_token_fails_validation(): void
    {
        $event = $this->openEvent();
        [$user] = $this->studentUserInHouse($this->java);

        Sanctum::actingAs($user);
        $this->postJson('/api/v1/attendance/verify', $this->payload($event, 'not-a-hex-token!!'))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['token']);
    }

    public function test_unknown_token_is_rejected_as_invalid_and_traced(): void
    {
        $event = $this->openEvent();
        [$user] = $this->studentUserInHouse($this->java);

        Sanctum::actingAs($user);
        $this->postJson('/api/v1/attendance/verify', $this->payload($event, str_repeat('ab', 8)))
            ->assertStatus(422);

        $attempt = AttendanceAttempt::firstWhere('event_id', $event->id);
        $this->assertSame(RejectReason::InvalidQr, $attempt->reject_reason);
        $this->assertSame(0, Attendance::count());
    }

    public function test_reused_window_token_is_rejected_as_duplicate(): void
    {
        $event = $this->openEvent();
        [$user] = $this->studentUserInHouse($this->java);
        $token = $this->tokenForWindow($event);

        Sanctum::actingAs($user);
        $this->postJson('/api/v1/attendance/verify', $this->payload($event, $token))->assertCreated();

        // Same token again: the attendance unique rule rejects it (409) and
        // the attempt trail records the duplicate.
        $this->postJson('/api/v1/attendance/verify', $this->payload($event, $token))->assertStatus(409);

        $this->assertSame(1, Attendance::count());
        $this->assertNotNull(AttendanceAttempt::where('event_id', $event->id)
            ->where('result', 'rejected')
            ->where('reject_reason', 'duplicate')
            ->first());
    }

    public function test_outside_geofence_is_rejected_and_distance_recorded(): void
    {
        $event = $this->openEvent();
        [$user] = $this->studentUserInHouse($this->java);

        Sanctum::actingAs($user);
        // ~1.1 km north of the venue, well past the 100 m radius.
        $this->postJson('/api/v1/attendance/verify', $this->payload(
            $event,
            $this->tokenForWindow($event),
            ['latitude' => 10.3257],
        ))->assertStatus(422);

        $attempt = AttendanceAttempt::firstWhere('event_id', $event->id);
        $this->assertSame(RejectReason::OutsideGeofence, $attempt->reject_reason);
        $this->assertGreaterThan(100.0, (float) $attempt->distance_m);
        $this->assertSame(0, Attendance::count());
    }

    public function test_poor_gps_accuracy_is_rejected(): void
    {
        $event = $this->openEvent();
        [$user] = $this->studentUserInHouse($this->java);

        Sanctum::actingAs($user);
        $this->postJson('/api/v1/attendance/verify', $this->payload(
            $event,
            $this->tokenForWindow($event),
            ['gps_accuracy' => 200],
        ))->assertStatus(422);

        $attempt = AttendanceAttempt::firstWhere('event_id', $event->id);
        $this->assertSame(RejectReason::PoorGpsAccuracy, $attempt->reject_reason);
    }

    public function test_house_not_participating_is_rejected(): void
    {
        $event = $this->openEvent();
        $other = House::factory()->create();
        [$user] = $this->studentUserInHouse($other);

        Sanctum::actingAs($user);
        $this->postJson('/api/v1/attendance/verify', $this->payload($event, $this->tokenForWindow($event)))
            ->assertStatus(422);

        $attempt = AttendanceAttempt::firstWhere('event_id', $event->id);
        $this->assertSame(RejectReason::HouseNotAllowed, $attempt->reject_reason);
    }

    public function test_student_without_active_house_is_rejected(): void
    {
        $event = $this->openEvent();
        $user = User::factory()->create(['role' => UserRole::Student]);
        Student::factory()->create(['user_id' => $user->id]); // no assignment

        Sanctum::actingAs($user);
        $this->postJson('/api/v1/attendance/verify', $this->payload($event, $this->tokenForWindow($event)))
            ->assertStatus(422);

        $attempt = AttendanceAttempt::firstWhere('event_id', $event->id);
        $this->assertSame(RejectReason::NoHouseAssigned, $attempt->reject_reason);
    }

    public function test_closed_check_in_window_is_rejected(): void
    {
        // Scheduled but starting only in an hour: the window has not opened.
        $event = Event::factory()->ongoingWithGeofence()->create([
            'status' => 'scheduled',
            'starts_at' => now()->addHour(),
            'ends_at' => now()->addHours(3),
        ]);
        $event->houses()->sync([$this->java->id]);
        [$user] = $this->studentUserInHouse($this->java);

        Sanctum::actingAs($user);
        $this->postJson('/api/v1/attendance/verify', $this->payload($event, $this->tokenForWindow($event)))
            ->assertStatus(422);

        $attempt = AttendanceAttempt::firstWhere('event_id', $event->id);
        $this->assertSame(RejectReason::EventNotOpen, $attempt->reject_reason);
    }

    public function test_non_student_roles_cannot_verify(): void
    {
        $event = $this->openEvent();

        foreach ([
            $this->admin,
            User::factory()->houseOfficer()->create(['officer_house_id' => $this->java->id]),
            User::factory()->faculty()->create(),
        ] as $actor) {
            Sanctum::actingAs($actor);
            $this->postJson('/api/v1/attendance/verify', $this->payload($event, $this->tokenForWindow($event)))
                ->assertForbidden();
        }

        // A student-role account without a linked student profile is also 403.
        Sanctum::actingAs(User::factory()->create(['role' => UserRole::Student]));
        $this->postJson('/api/v1/attendance/verify', $this->payload($event, $this->tokenForWindow($event)))
            ->assertForbidden();

        $this->assertSame(0, AttendanceAttempt::count());
    }
}

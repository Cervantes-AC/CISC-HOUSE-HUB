<?php

namespace Tests\Feature\Database;

use App\Models\House;
use App\Models\Student;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * Verifies the non-negotiable data-integrity rules from constraints.md §4
 * are enforced by the PostgreSQL schema itself, not only by application code.
 *
 * Each violating statement runs inside its own transaction so a PostgreSQL
 * aborted-transaction state is rolled back to a savepoint and the outer
 * RefreshDatabase transaction stays usable.
 */
class SchemaIntegrityTest extends TestCase
{
    /**
     * Assert the callback raises a QueryException whose message contains the
     * given SQLSTATE or fragment.
     */
    private function assertViolation(callable $fn, string $fragment): void
    {
        $thrown = null;

        try {
            DB::transaction($fn);
        } catch (QueryException $e) {
            $thrown = $e;
        }

        $this->assertNotNull($thrown, "Expected a constraint violation containing '{$fragment}'.");
        $this->assertStringContainsString($fragment, $thrown->getMessage());
    }

    private function event(int $createdBy): int
    {
        return DB::table('events')->insertGetId([
            'title' => 'House Meet',
            'venue_name' => 'Gym',
            'starts_at' => now()->subHour()->toDateTimeString(),
            'ends_at' => now()->addHour()->toDateTimeString(),
            'qr_secret' => str_repeat('a', 32),
            'created_by' => $createdBy,
        ]);
    }

    public function test_student_number_is_unique(): void
    {
        Student::factory()->create(['student_number' => '20000001']);

        $this->assertViolation(
            fn () => DB::table('students')->insert($this->studentRow('20000001')),
            'duplicate key value'
        );
    }

    public function test_only_one_active_house_assignment_per_student(): void
    {
        $house = House::factory()->create();
        $other = House::factory()->create();
        $student = Student::factory()->create();
        $admin = User::factory()->admin()->create();

        $assign = function (int $houseId) use ($student, $admin) {
            DB::table('house_assignments')->insert([
                'student_id' => $student->id,
                'house_id' => $houseId,
                'assigned_by' => $admin->id,
                'assigned_at' => now()->toDateTimeString(),
                'ended_at' => null,
            ]);
        };

        $assign($house->id);

        // A second OPEN assignment violates the partial unique index.
        $this->assertViolation(fn () => $assign($other->id), 'house_assignments_one_active_uq');

        // But once the first is closed, a transfer is allowed.
        DB::table('house_assignments')->where('student_id', $student->id)->update(['ended_at' => now()->toDateTimeString()]);
        $assign($other->id);
        $this->assertSame(2, DB::table('house_assignments')->where('student_id', $student->id)->count());
    }

    public function test_attendance_is_unique_per_student_per_event(): void
    {
        $house = House::factory()->create();
        $student = Student::factory()->create();
        $admin = User::factory()->admin()->create();
        $eventId = $this->event($admin->id);

        $row = fn () => [
            'event_id' => $eventId,
            'student_id' => $student->id,
            'house_id' => $house->id,
            'method' => 'manual',
            'recorded_by' => $admin->id,
            'manual_reason' => 'Captain entry',
            'checked_in_at' => now()->toDateTimeString(),
        ];

        DB::table('attendance')->insert($row());
        $this->assertViolation(fn () => DB::table('attendance')->insert($row()), 'attendance_one_per_event');
    }

    public function test_manual_attendance_requires_recorder_and_reason(): void
    {
        $house = House::factory()->create();
        $student = Student::factory()->create();
        $admin = User::factory()->admin()->create();
        $eventId = $this->event($admin->id);

        $this->assertViolation(
            fn () => DB::table('attendance')->insert([
                'event_id' => $eventId,
                'student_id' => $student->id,
                'house_id' => $house->id,
                'method' => 'manual',
                'checked_in_at' => now()->toDateTimeString(),
                // recorded_by and manual_reason omitted
            ]),
            'attendance_manual_needs_officer'
        );
    }

    public function test_qr_attendance_requires_distance(): void
    {
        $house = House::factory()->create();
        $student = Student::factory()->create();
        $admin = User::factory()->admin()->create();
        $eventId = $this->event($admin->id);

        $this->assertViolation(
            fn () => DB::table('attendance')->insert([
                'event_id' => $eventId,
                'student_id' => $student->id,
                'house_id' => $house->id,
                'method' => 'qr_geofence',
                'checked_in_at' => now()->toDateTimeString(),
                // distance_m omitted
            ]),
            'attendance_qr_needs_distance'
        );
    }

    public function test_point_award_void_requires_complete_void_data(): void
    {
        $house = House::factory()->create();
        $admin = User::factory()->admin()->create();
        $eventId = $this->event($admin->id);

        // Partial void data (voided_at set but no reason) is rejected.
        $this->assertViolation(
            fn () => DB::table('point_awards')->insert([
                'house_id' => $house->id,
                'event_id' => $eventId,
                'points' => 10,
                'awarded_by' => $admin->id,
                'awarded_at' => now()->toDateTimeString(),
                'voided_at' => now()->toDateTimeString(),
            ]),
            'point_awards_void_complete'
        );
    }

    public function test_point_award_needs_a_source(): void
    {
        $house = House::factory()->create();
        $admin = User::factory()->admin()->create();

        $this->assertViolation(
            fn () => DB::table('point_awards')->insert([
                'house_id' => $house->id,
                'points' => 5,
                'awarded_by' => $admin->id,
                'awarded_at' => now()->toDateTimeString(),
            ]),
            'point_awards_needs_source'
        );
    }

    public function test_audit_logs_is_append_only(): void
    {
        $admin = User::factory()->admin()->create();
        $id = DB::table('audit_logs')->insertGetId([
            'actor_user_id' => $admin->id,
            'action' => 'test.write',
            'entity_type' => 'user',
            'entity_id' => $admin->id,
            'created_at' => now()->toDateTimeString(),
        ]);

        $this->assertViolation(
            fn () => DB::table('audit_logs')->where('id', $id)->update(['action' => 'tampered']),
            'append-only'
        );

        $this->assertViolation(
            fn () => DB::table('audit_logs')->where('id', $id)->delete(),
            'append-only'
        );
    }

    public function test_house_color_must_be_hex(): void
    {
        $this->assertViolation(
            fn () => DB::table('houses')->insert([
                'name' => 'BadColor',
                'color_hex' => '#GGGGGG',
            ]),
            'houses_color_hex_check'
        );
    }

    public function test_house_officer_must_have_a_house(): void
    {
        $this->assertViolation(
            fn () => DB::table('users')->insert([
                'email' => 'orphan@example.com',
                'password_hash' => 'x',
                'full_name' => 'Orphan Officer',
                'role' => 'house_officer',
                'officer_house_id' => null,
            ]),
            'users_officer_has_house'
        );
    }

    public function test_email_must_be_well_formed(): void
    {
        $this->assertViolation(
            fn () => DB::table('users')->insert([
                'email' => 'not-an-email',
                'password_hash' => 'x',
                'full_name' => 'Bad Email',
                'role' => 'student',
            ]),
            'users_email_format'
        );
    }

    public function test_event_time_order_is_enforced(): void
    {
        $admin = User::factory()->admin()->create();

        $this->assertViolation(
            fn () => DB::table('events')->insert([
                'title' => 'Backwards',
                'venue_name' => 'Gym',
                'starts_at' => now()->addHour()->toDateTimeString(),
                'ends_at' => now()->subHour()->toDateTimeString(),
                'qr_secret' => str_repeat('b', 32),
                'created_by' => $admin->id,
            ]),
            'events_time_order'
        );
    }

    public function test_event_geofence_is_all_or_nothing(): void
    {
        $admin = User::factory()->admin()->create();

        // Latitude present but longitude/radius missing.
        $this->assertViolation(
            fn () => DB::table('events')->insert([
                'title' => 'Partial Geofence',
                'venue_name' => 'Gym',
                'venue_latitude' => 14.123,
                'starts_at' => now()->subHour()->toDateTimeString(),
                'ends_at' => now()->addHour()->toDateTimeString(),
                'qr_secret' => str_repeat('c', 32),
                'created_by' => $admin->id,
            ]),
            'events_geofence_complete'
        );
    }

    public function test_account_status_and_is_active_must_agree(): void
    {
        // audit §8.3 Stage 1: `is_active` (the login gate) and `account_status`
        // can never diverge. A row claiming to be able to log in while not
        // "active" (or vice-versa) is rejected at the database level.
        $this->assertViolation(
            fn () => DB::table('users')->insert([
                'email' => 'inconsistent@example.com',
                'password_hash' => 'x',
                'full_name' => 'Bad Pair',
                'role' => 'student',
                'is_active' => true,
                'account_status' => 'pending',
            ]),
            'users_account_status_is_active_consistent'
        );

        // A valid combination succeeds.
        DB::table('users')->insert([
            'email' => 'consistent@example.com',
            'password_hash' => 'x',
            'full_name' => 'Good Pair',
            'role' => 'student',
            'is_active' => false,
            'account_status' => 'pending',
        ]);
        $this->assertDatabaseHas('users', ['email' => 'consistent@example.com', 'account_status' => 'pending']);
    }

    public function test_model_keeps_is_active_and_account_status_in_sync(): void
    {
        $user = User::factory()->create(['role' => 'student', 'is_active' => false]);
        $this->assertSame('pending', $user->account_status->value);

        $user->is_active = true;
        $user->save();
        $this->assertSame('active', $user->fresh()->account_status->value);
    }

    public function test_house_rankings_view_ignores_voided_awards(): void
    {
        $house = House::factory()->create(['name' => 'Rankers', 'color_hex' => '#123456']);
        $admin = User::factory()->admin()->create();
        $eventId = $this->event($admin->id);

        DB::table('point_awards')->insert([
            'house_id' => $house->id, 'event_id' => $eventId, 'points' => 30,
            'awarded_by' => $admin->id, 'awarded_at' => now()->toDateTimeString(),
        ]);
        DB::table('point_awards')->insert([
            'house_id' => $house->id, 'event_id' => $eventId, 'points' => 100,
            'awarded_by' => $admin->id, 'awarded_at' => now()->toDateTimeString(),
            'voided_at' => now()->toDateTimeString(), 'voided_by' => $admin->id,
            'void_reason' => 'error',
        ]);

        $row = DB::table('house_rankings')->where('house_id', $house->id)->first();

        $this->assertSame(30, (int) $row->total_points);
    }

    /**
     * @return array<string, mixed>
     */
    private function studentRow(string $number): array
    {
        return [
            'student_number' => $number,
            'first_name' => 'Foo',
            'last_name' => 'Bar',
            'course' => 'BSIT',
            'year_level' => 1,
            'is_active' => true,
            'created_at' => now()->toDateTimeString(),
            'updated_at' => now()->toDateTimeString(),
        ];
    }
}

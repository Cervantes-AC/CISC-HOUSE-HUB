<?php

namespace Tests\Feature\Api;

use App\Models\Announcement;
use App\Models\Attendance;
use App\Models\Event;
use App\Models\House;
use App\Models\HouseAssignment;
use App\Models\Student;
use App\Models\User;
use App\Services\QrTokenService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Defects found by driving the web, mobile and desktop contracts against the API. */
class IntegrationRegressionTest extends TestCase
{
    use RefreshDatabase;

    private function admin(): User
    {
        return User::factory()->create(['role' => 'admin', 'is_active' => true]);
    }

    public function test_a_created_student_is_returned_with_its_database_defaults(): void
    {
        $this->actingAs($this->admin())->postJson('/api/v1/students', [
            'student_number' => '2026-0001',
            'first_name' => 'Ana',
            'last_name' => 'Cruz',
            'course' => 'BSCS',
            'year_level' => 2,
        ])->assertCreated()->assertJsonPath('data.is_active', true);
    }

    public function test_an_announcement_can_be_archived_in_the_second_it_was_published(): void
    {
        $this->freezeSecond();
        $admin = $this->admin();
        $announcement = Announcement::factory()->create(['author_id' => $admin->id, 'published_at' => null, 'expires_at' => null]);

        $this->actingAs($admin)->postJson("/api/v1/announcements/{$announcement->id}/publish")->assertOk();
        $this->actingAs($admin)->postJson("/api/v1/announcements/{$announcement->id}/archive")->assertOk();

        $this->travel(2)->seconds();
        $this->assertTrue($announcement->refresh()->isArchived());
    }

    public function test_a_check_in_that_loses_the_duplicate_race_gets_a_conflict(): void
    {
        $this->freezeSecond();
        $house = House::factory()->create();
        $user = User::factory()->create(['role' => 'student', 'is_active' => true]);
        $student = Student::factory()->create(['user_id' => $user->id]);
        HouseAssignment::create(['student_id' => $student->id, 'house_id' => $house->id, 'assigned_by' => $this->admin()->id, 'assigned_at' => now()->subDay()]);
        $event = Event::factory()->create([
            'status' => 'ongoing', 'starts_at' => now()->subHour(), 'ends_at' => now()->addHour(),
            'checkin_opens_at' => null, 'checkin_closes_at' => null,
            'venue_latitude' => 14.6, 'venue_longitude' => 121.0, 'geofence_radius_m' => 100, 'max_gps_accuracy_m' => 50,
        ]);
        $event->houses()->sync([$house->id]);
        $qr = app(QrTokenService::class);
        $token = $qr->current($event->refresh())['token'];

        // A rival request commits its row after our duplicate pre-check has passed.
        Attendance::creating(function (Attendance $row): void {
            DB::table('attendance')->insert([
                'event_id' => $row->event_id, 'student_id' => $row->student_id, 'house_id' => $row->house_id,
                'method' => 'qr_geofence', 'distance_m' => 1,
            ]);
        });

        $this->actingAs($user)->postJson('/api/v1/attendance/verify', [
            'event_id' => $event->id, 'token' => $token, 'latitude' => 14.6, 'longitude' => 121.0, 'gps_accuracy' => 5,
        ])->assertStatus(409)->assertJsonPath('message', 'Check-in rejected: duplicate');

        Attendance::flushEventListeners();
    }

    public function test_any_other_unique_constraint_race_is_a_conflict_not_a_server_error(): void
    {
        // The rival row appears between validation and insert.
        Student::creating(function (Student $row): void {
            DB::table('students')->insert([
                'student_number' => $row->student_number, 'first_name' => 'R', 'last_name' => 'R',
                'course' => 'BSCS', 'year_level' => 1,
            ]);
        });

        $this->actingAs($this->admin())->postJson('/api/v1/students', [
            'student_number' => '2026-0002', 'first_name' => 'Ana', 'last_name' => 'Cruz',
            'course' => 'BSCS', 'year_level' => 2,
        ])->assertStatus(409);

        Student::flushEventListeners();
    }

    public function test_suspending_an_account_revokes_its_app_tokens_for_good(): void
    {
        $user = User::factory()->create(['role' => 'student', 'is_active' => true]);
        $user->createToken('phone', ['mobile']);

        $this->actingAs($this->admin())
            ->postJson("/api/v1/users/{$user->id}/suspend", ['reason' => 'lost phone'])
            ->assertOk();

        $this->assertSame(0, $user->tokens()->count());
    }

    public function test_resetting_a_password_revokes_existing_tokens_and_sessions(): void
    {
        $user = User::factory()->create(['role' => 'student', 'is_active' => true]);
        $user->createToken('phone', ['mobile']);
        DB::table('sessions')->insert(['id' => 'stolen', 'user_id' => $user->id, 'payload' => '', 'last_activity' => time()]);

        $this->postJson('/api/v1/auth/reset-password', [
            'email' => $user->email,
            'token' => Password::createToken($user),
            'password' => 'newpassword1',
            'password_confirmation' => 'newpassword1',
        ])->assertOk();

        $this->assertSame(0, $user->tokens()->count());
        $this->assertDatabaseMissing('sessions', ['user_id' => $user->id]);
    }

    // One request per case: PostgreSQL aborts the test's transaction after the first error.
    #[DataProvider('unparseableFilters')]
    public function test_values_the_database_cannot_parse_are_rejected_as_invalid_input(string $path): void
    {
        $this->actingAs($this->admin())->getJson("/api/v1/{$path}")->assertStatus(400);
    }

    public static function unparseableFilters(): array
    {
        return [['events?from=notadate'], ['audit-logs?from=notadate'], ['point-awards?to=zzz']];
    }

    public function test_an_out_of_range_number_is_rejected_as_invalid_input(): void
    {
        $this->actingAs($this->admin())
            ->postJson('/api/v1/point-rules', ['name' => 'Huge', 'points' => 3000000000])
            ->assertStatus(400);
    }

    public function test_cors_preflight_allows_the_csrf_header_the_web_app_sends(): void
    {
        $response = $this->call('OPTIONS', '/api/v1/auth/login', server: [
            'HTTP_ORIGIN' => config('cors.allowed_origins')[0],
            'HTTP_ACCESS_CONTROL_REQUEST_METHOD' => 'POST',
            'HTTP_ACCESS_CONTROL_REQUEST_HEADERS' => 'x-xsrf-token',
        ]);

        $this->assertStringContainsString('x-xsrf-token', strtolower((string) $response->headers->get('Access-Control-Allow-Headers')));
    }
}

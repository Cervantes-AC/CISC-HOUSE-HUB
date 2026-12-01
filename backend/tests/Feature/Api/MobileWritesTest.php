<?php

namespace Tests\Feature\Api;

use App\Models\Attendance;
use App\Models\Event;
use App\Models\House;
use App\Models\HouseAssignment;
use App\Models\PointAward;
use App\Models\Student;
use App\Models\User;
use Tests\TestCase;

/**
 * What a mobile token may change. Officers get their web features, still limited
 * to their own house by the same policies; students keep check-in and their inbox.
 */
class MobileWritesTest extends TestCase
{
    private const PASSWORD = 'secret-password';

    private House $java;

    private House $python;

    private User $officer;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->admin()->create();
        $this->java = House::factory()->create();
        $this->python = House::factory()->create();
        $this->officer = User::factory()->houseOfficer()->create([
            'officer_house_id' => $this->java->id,
            'password_hash' => self::PASSWORD,
        ]);
    }

    private function token(User $user): string
    {
        $this->app['auth']->forgetGuards();

        return $this->postJson('/api/v1/auth/token', [
            'email' => $user->email, 'password' => self::PASSWORD, 'device_name' => 'phone-'.$user->id,
        ])->assertCreated()->json('data.token');
    }

    private function student(House $house): Student
    {
        $student = Student::factory()->create();
        HouseAssignment::create([
            'student_id' => $student->id, 'house_id' => $house->id, 'assigned_by' => $this->admin->id,
            'assigned_at' => now()->subDays(2), 'ended_at' => null,
        ]);

        return $student;
    }

    private function event(array $houses, string $status = 'scheduled'): Event
    {
        $event = Event::factory()->create([
            'status' => $status, 'starts_at' => now()->subHour(), 'ends_at' => now()->addHour(),
            'created_by' => $this->officer->id,
        ]);
        $event->houses()->sync(array_map(fn (House $h) => $h->id, $houses));

        return $event;
    }

    private function eventBody(array $houseIds): array
    {
        return [
            'title' => 'Mobile event', 'venue_name' => 'Hall', 'house_ids' => $houseIds,
            'starts_at' => now()->addDay()->toIso8601String(), 'ends_at' => now()->addDay()->addHour()->toIso8601String(),
        ];
    }

    public function test_an_officer_runs_an_event_for_their_house_from_the_phone(): void
    {
        $token = $this->token($this->officer);

        $id = $this->withToken($token)->postJson('/api/v1/events', $this->eventBody([$this->java->id]))
            ->assertCreated()->json('data.id');
        $this->withToken($token)->patchJson("/api/v1/events/{$id}", ['title' => 'Renamed'])->assertOk();
        $this->withToken($token)->patchJson("/api/v1/events/{$id}/status", ['status' => 'scheduled'])->assertOk();

        $this->assertDatabaseHas('events', ['id' => $id, 'title' => 'Renamed', 'status' => 'scheduled']);
    }

    public function test_an_officer_cannot_create_an_event_for_another_house_or_delete_one(): void
    {
        $token = $this->token($this->officer);
        $event = $this->event([$this->java]);

        $this->withToken($token)->postJson('/api/v1/events', $this->eventBody([$this->python->id]))->assertStatus(422);
        $this->withToken($token)->deleteJson("/api/v1/events/{$event->id}")->assertForbidden();
        $this->assertDatabaseHas('events', ['id' => $event->id]);
    }

    public function test_an_officer_records_and_corrects_attendance_for_their_own_house(): void
    {
        $token = $this->token($this->officer);
        $event = $this->event([$this->java, $this->python]);
        $mine = $this->student($this->java);
        $theirs = $this->student($this->python);

        $this->withToken($token)->postJson("/api/v1/events/{$event->id}/attendance", [
            'student_id' => $mine->id, 'reason' => 'phone died',
        ])->assertCreated();
        $this->withToken($token)->postJson("/api/v1/events/{$event->id}/attendance", [
            'student_id' => $theirs->id, 'reason' => 'x',
        ])->assertStatus(422);

        $row = Attendance::where('student_id', $mine->id)->firstOrFail();
        $this->withToken($token)->deleteJson("/api/v1/attendance/{$row->id}", ['reason' => 'wrong student'])->assertNoContent();
    }

    public function test_an_officer_awards_and_voids_points_for_their_own_house_only(): void
    {
        $token = $this->token($this->officer);
        $event = $this->event([$this->java, $this->python]);

        $id = $this->withToken($token)->postJson('/api/v1/point-awards', [
            'house_id' => $this->java->id, 'event_id' => $event->id, 'points' => 5, 'remarks' => 'won',
        ])->assertCreated()->json('data.id');
        $this->withToken($token)->postJson('/api/v1/point-awards', [
            'house_id' => $this->python->id, 'event_id' => $event->id, 'points' => 5, 'remarks' => 'no',
        ])->assertForbidden();
        $this->withToken($token)->postJson("/api/v1/point-awards/{$id}/void", ['void_reason' => 'mistake'])->assertOk();

        $this->assertNotNull(PointAward::find($id)->voided_at);
    }

    public function test_an_officer_posts_publishes_and_archives_an_announcement_for_their_house(): void
    {
        $token = $this->token($this->officer);

        $id = $this->withToken($token)->postJson('/api/v1/announcements', [
            'title' => 'Practice', 'body' => 'Tomorrow', 'house_id' => $this->java->id,
        ])->assertCreated()->json('data.id');
        $this->withToken($token)->patchJson("/api/v1/announcements/{$id}", ['body' => 'Moved'])->assertOk();
        $this->withToken($token)->postJson("/api/v1/announcements/{$id}/publish")->assertOk();
        $this->withToken($token)->postJson("/api/v1/announcements/{$id}/archive")->assertOk();

        $this->withToken($token)->postJson('/api/v1/announcements', ['title' => 'All', 'body' => 'x'])->assertStatus(422);
    }

    public function test_an_officer_still_cannot_do_administrator_work_from_the_phone(): void
    {
        $token = $this->token($this->officer);
        $student = $this->student($this->java);

        $this->withToken($token)->getJson('/api/v1/users')->assertForbidden();
        $this->withToken($token)->postJson('/api/v1/users', [])->assertForbidden();
        $this->withToken($token)->postJson('/api/v1/students', [])->assertForbidden();
        $this->withToken($token)->postJson('/api/v1/houses', [])->assertForbidden();
        $this->withToken($token)->postJson('/api/v1/house-assignments', ['student_id' => $student->id, 'house_id' => $this->python->id])->assertForbidden();
        $this->withToken($token)->postJson('/api/v1/point-rules', [])->assertForbidden();
        $this->withToken($token)->postJson('/api/v1/users/'.$this->admin->id.'/suspend', ['reason' => 'x'])->assertForbidden();
    }

    public function test_an_officer_reads_their_house_roster_and_reports_on_the_phone(): void
    {
        $token = $this->token($this->officer);
        $this->student($this->java);
        $this->student($this->python);

        $this->assertCount(1, $this->withToken($token)->getJson('/api/v1/students?house_id='.$this->java->id)->assertOk()->json('data'));
        $this->withToken($token)->getJson('/api/v1/reports/membership')->assertOk()->assertJsonPath('meta.houses.0.house_id', $this->java->id);
        $this->withToken($token)->getJson('/api/v1/reports/attendance')->assertOk();
    }

    public function test_a_student_keeps_check_in_the_inbox_and_nothing_else_from_the_phone(): void
    {
        $student = User::factory()->create(['password_hash' => self::PASSWORD]);
        $token = $this->token($student);
        $event = $this->event([$this->java]);

        $this->withToken($token)->postJson('/api/v1/attendance/verify', [])->assertStatus(400);
        $this->withToken($token)->postJson('/api/v1/notifications/mark-all-read')->assertOk();
        $this->withToken($token)->postJson('/api/v1/events', $this->eventBody([$this->java->id]))->assertForbidden();
        $this->withToken($token)->patchJson("/api/v1/events/{$event->id}", ['title' => 'x'])->assertForbidden();
        $this->withToken($token)->postJson("/api/v1/events/{$event->id}/attendance", [])->assertForbidden();
        $this->withToken($token)->postJson('/api/v1/point-awards', [])->assertForbidden();
        $this->withToken($token)->postJson('/api/v1/announcements', [])->assertForbidden();
    }

    public function test_an_officer_cannot_check_in_like_a_student(): void
    {
        $token = $this->token($this->officer);

        $this->withToken($token)->postJson('/api/v1/attendance/verify', [])->assertForbidden();
    }
}

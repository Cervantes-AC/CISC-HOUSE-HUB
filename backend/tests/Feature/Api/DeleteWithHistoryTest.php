<?php

namespace Tests\Feature\Api;

use App\Models\House;
use App\Models\Student;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Deleting something that other records point to is a conflict (409), not a database crash. */
class DeleteWithHistoryTest extends TestCase
{
    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->admin()->create();
        Sanctum::actingAs($this->admin);
    }

    private function house(): int
    {
        return $this->postJson('/api/v1/houses', ['name' => 'Ruby', 'color_hex' => '#aa0000'])
            ->assertCreated()->json('data.id');
    }

    private function event(int $houseId): int
    {
        return $this->postJson('/api/v1/events', [
            'title' => 'T', 'venue_name' => 'V', 'house_ids' => [$houseId],
            'starts_at' => now()->toIso8601String(), 'ends_at' => now()->addHour()->toIso8601String(),
        ])->assertCreated()->json('data.id');
    }

    public function test_an_event_with_check_in_attempts_cannot_be_deleted(): void
    {
        $event = $this->event($this->house());
        DB::table('attendance_attempts')->insert([
            'event_id' => $event,
            'student_id' => Student::factory()->create()->id,
            'user_id' => $this->admin->id,
            'result' => 'rejected',
            'reject_reason' => 'outside_geofence',
        ]);

        $this->deleteJson("/api/v1/events/{$event}")->assertStatus(409);
        $this->assertDatabaseHas('events', ['id' => $event]);
    }

    public function test_an_event_with_point_awards_cannot_be_deleted(): void
    {
        $house = $this->house();
        $event = $this->event($house);
        $this->postJson('/api/v1/point-awards', [
            'house_id' => $house, 'event_id' => $event, 'points' => 5, 'remarks' => 'r',
        ])->assertCreated();

        $this->deleteJson("/api/v1/events/{$event}")->assertStatus(409);
        $this->assertDatabaseHas('events', ['id' => $event]);
    }

    public function test_an_unused_event_can_still_be_deleted(): void
    {
        $event = $this->event($this->house());

        $this->deleteJson("/api/v1/events/{$event}")->assertNoContent();
    }

    public function test_a_house_with_an_officer_cannot_be_deleted(): void
    {
        $house = $this->house();
        User::factory()->create(['role' => 'house_officer', 'officer_house_id' => $house]);

        $this->deleteJson("/api/v1/houses/{$house}")->assertStatus(409);
        $this->assertNotNull(House::find($house));
    }

    public function test_a_house_that_took_part_in_an_event_cannot_be_deleted(): void
    {
        $house = $this->house();
        $this->event($house);

        $this->deleteJson("/api/v1/houses/{$house}")->assertStatus(409);
        $this->assertDatabaseHas('event_houses', ['house_id' => $house]);
    }

    public function test_a_house_with_an_announcement_cannot_be_deleted(): void
    {
        $house = $this->house();
        $this->postJson('/api/v1/announcements', ['title' => 'T', 'body' => 'B', 'house_id' => $house])
            ->assertCreated();

        $this->deleteJson("/api/v1/houses/{$house}")->assertStatus(409);
    }

    public function test_an_unused_house_can_still_be_deleted(): void
    {
        $this->deleteJson("/api/v1/houses/{$this->house()}")->assertNoContent();
    }
}

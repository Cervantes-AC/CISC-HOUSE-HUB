<?php

namespace Tests\Feature\Api\Events;

use App\Enums\UserRole;
use App\Models\Attendance;
use App\Models\AuditLog;
use App\Models\Event;
use App\Models\House;
use App\Models\Student;
use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Event CRUD + lifecycle (Module 3). Proves: reads are open to every
 * authenticated role but drafts stay private; writes follow EventPolicy;
 * the geofence all-or-nothing and time-order constraints are validated;
 * qr_secret never leaves the backend; and events with attendance history
 * cannot be deleted.
 */
class EventManagementTest extends TestCase
{
    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->admin()->create();
    }

    private function validPayload(int $houseId): array
    {
        return [
            'title' => 'House Olympics',
            'venue_name' => 'CISC Gym',
            'starts_at' => now()->addDay()->toIso8601String(),
            'ends_at' => now()->addDay()->addHours(3)->toIso8601String(),
            'house_ids' => [$houseId],
        ];
    }

    public function test_guest_cannot_see_events(): void
    {
        $this->getJson('/api/v1/events')->assertUnauthorized();
        $this->getJson('/api/v1/events/1')->assertUnauthorized();
    }

    public function test_events_are_listed_latest_start_first_across_pages(): void
    {
        // Created out of date order, so insertion order cannot pass by luck.
        $middle = Event::factory()->create(['starts_at' => now()->addDays(2), 'ends_at' => now()->addDays(2)->addHour()]);
        $latest = Event::factory()->create(['starts_at' => now()->addDays(3), 'ends_at' => now()->addDays(3)->addHour()]);
        $oldest = Event::factory()->create(['starts_at' => now()->addDay(), 'ends_at' => now()->addDay()->addHour()]);
        // Same start as the middle one: the newer record comes first, so no row can repeat across pages.
        $twin = Event::factory()->create(['starts_at' => $middle->starts_at, 'ends_at' => $middle->ends_at]);

        Sanctum::actingAs($this->admin);

        $this->getJson('/api/v1/events')->assertOk()
            ->assertJsonPath('data.*.id', [$latest->id, $twin->id, $middle->id, $oldest->id]);
        $this->getJson('/api/v1/events?per_page=2&page=2')->assertOk()
            ->assertJsonPath('data.*.id', [$middle->id, $oldest->id]);
    }

    public function test_from_keeps_live_and_future_events_and_to_keeps_finished_ones(): void
    {
        $finished = Event::factory()->create(['starts_at' => now()->subDays(2), 'ends_at' => now()->subDays(2)->addHour()]);
        // Started an hour ago and still running: it belongs to "upcoming", not "past".
        $live = Event::factory()->create(['starts_at' => now()->subHour(), 'ends_at' => now()->addHours(2)]);
        $future = Event::factory()->create(['starts_at' => now()->addDay(), 'ends_at' => now()->addDay()->addHour()]);

        Sanctum::actingAs($this->admin);
        $now = urlencode(now()->toIso8601String());

        $this->getJson("/api/v1/events?from={$now}")->assertOk()
            ->assertJsonPath('data.*.id', [$future->id, $live->id]);
        $this->getJson("/api/v1/events?to={$now}")->assertOk()
            ->assertJsonPath('data.*.id', [$finished->id]);
    }

    public function test_all_roles_see_published_events_but_not_others_drafts(): void
    {
        $published = Event::factory()->create(['status' => 'scheduled']);
        $draft = Event::factory()->create(['status' => 'draft']);

        foreach ([
            User::factory()->create(['role' => UserRole::Student]),
            User::factory()->houseOfficer()->create(),
            User::factory()->faculty()->create(),
        ] as $actor) {
            Sanctum::actingAs($actor);
            $this->getJson('/api/v1/events')->assertOk()->assertJsonPath('meta.total', 1);
            $this->getJson("/api/v1/events/{$draft->id}")->assertForbidden();
        }

        Sanctum::actingAs($this->admin);
        $this->getJson('/api/v1/events')->assertOk()->assertJsonPath('meta.total', 2);
    }

    public function test_admin_creates_event_and_it_is_audited_without_secrets(): void
    {
        Sanctum::actingAs($this->admin);
        $house = House::factory()->create();

        $response = $this->postJson('/api/v1/events', $this->validPayload($house->id) + [
            'venue_latitude' => 10.3157,
            'venue_longitude' => 123.8854,
            'geofence_radius_m' => 150,
        ])->assertCreated()
            ->assertJsonPath('data.status', 'draft')
            ->assertJsonMissingPath('data.qr_secret');

        $event = Event::firstWhere('title', 'House Olympics');
        $this->assertNotNull($event->qr_secret); // stored server-side only
        $this->assertTrue($event->houses->contains('id', $house->id));

        $audit = AuditLog::where('action', 'event.create')->first();
        $this->assertNotNull($audit);
        $this->assertSame((int) $event->id, $audit->entity_id);

        $response->assertJsonPath('data.geofence_radius_m', 150);
    }

    public function test_geofence_must_be_all_or_nothing(): void
    {
        Sanctum::actingAs($this->admin);
        $house = House::factory()->create();

        $this->postJson('/api/v1/events', $this->validPayload($house->id) + [
            'venue_latitude' => 10.3157,
        ])->assertStatus(422)->assertJsonValidationErrors(['venue_longitude', 'geofence_radius_m']);
    }

    public function test_event_times_are_validated(): void
    {
        Sanctum::actingAs($this->admin);
        $house = House::factory()->create();

        $payload = $this->validPayload($house->id);
        $payload['ends_at'] = $payload['starts_at'];

        $this->postJson('/api/v1/events', $payload)->assertStatus(422)
            ->assertJsonValidationErrors(['ends_at']);
    }

    public function test_non_officers_and_officers_from_other_houses_cannot_create(): void
    {
        $house = House::factory()->create();

        Sanctum::actingAs(User::factory()->faculty()->create());
        $this->postJson('/api/v1/events', $this->validPayload($house->id))->assertForbidden();

        Sanctum::actingAs(User::factory()->create(['role' => UserRole::Student]));
        $this->postJson('/api/v1/events', $this->validPayload($house->id))->assertForbidden();

        // An officer may only create events for their own house.
        $outsider = User::factory()->houseOfficer()->create();
        Sanctum::actingAs($outsider);
        $this->postJson('/api/v1/events', $this->validPayload($house->id))->assertStatus(422)
            ->assertJsonValidationErrors(['house_ids']);

        $ownHouse = User::factory()->houseOfficer()->create(['officer_house_id' => $house->id]);
        Sanctum::actingAs($ownHouse);
        $this->postJson('/api/v1/events', $this->validPayload($house->id))->assertCreated();
    }

    public function test_status_lifecycle_allows_only_legal_transitions(): void
    {
        Sanctum::actingAs($this->admin);
        $event = Event::factory()->create(['status' => 'draft']);

        $this->patchJson("/api/v1/events/{$event->id}/status", ['status' => 'ongoing'])
            ->assertStatus(409); // draft must be published first

        $this->patchJson("/api/v1/events/{$event->id}/status", ['status' => 'scheduled'])
            ->assertOk()->assertJsonPath('data.status', 'scheduled');

        $this->patchJson("/api/v1/events/{$event->id}/status", ['status' => 'completed'])
            ->assertStatus(409); // scheduled goes to ongoing, not completed

        $this->patchJson("/api/v1/events/{$event->id}/status", ['status' => 'cancelled'])
            ->assertOk()->assertJsonPath('data.status', 'cancelled');

        $this->assertNotNull(AuditLog::where('action', 'event.status')->first());
    }

    public function test_qr_token_endpoint_serves_display_value_to_staff_only(): void
    {
        $house = House::factory()->create();
        $event = Event::factory()->create(['status' => 'ongoing', 'created_by' => $this->admin->id]);
        $event->houses()->sync([$house->id]);

        Sanctum::actingAs(User::factory()->create(['role' => UserRole::Student]));
        $this->getJson("/api/v1/events/{$event->id}/qr-token")->assertForbidden();

        Sanctum::actingAs($this->admin);
        $this->getJson("/api/v1/events/{$event->id}/qr-token")
            ->assertOk()
            ->assertJsonPath('data.rotation_secs', $event->qr_rotation_secs)
            ->assertJsonMissingPath('data.qr_secret');

        // A participating house officer may also display the QR.
        Sanctum::actingAs(User::factory()->houseOfficer()->create(['officer_house_id' => $house->id]));
        $this->getJson("/api/v1/events/{$event->id}/qr-token")->assertOk();
    }

    public function test_event_with_attendance_history_cannot_be_deleted(): void
    {
        Sanctum::actingAs($this->admin);
        $event = Event::factory()->create();
        $student = Student::factory()->create();
        $house = House::factory()->create();

        Attendance::create([
            'event_id' => $event->id,
            'student_id' => $student->id,
            'house_id' => $house->id,
            'method' => 'manual',
            'recorded_by' => $this->admin->id,
            'manual_reason' => 'fixture',
        ]);

        $this->deleteJson("/api/v1/events/{$event->id}")->assertStatus(409);

        $this->deleteJson('/api/v1/events/'.Event::factory()->create()->id)->assertNoContent();
    }
}

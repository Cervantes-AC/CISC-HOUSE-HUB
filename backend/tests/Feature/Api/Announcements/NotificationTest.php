<?php

namespace Tests\Feature\Api\Announcements;

use App\Enums\NotificationType;
use App\Enums\UserRole;
use App\Models\Event;
use App\Models\House;
use App\Models\HouseAssignment;
use App\Models\Notification;
use App\Models\PointRule;
use App\Models\Student;
use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * The notification inbox (Module 9, backend.md §6.2: "only own
 * notifications"). Reads are hard-scoped to the caller, marking read is
 * idempotent, and fan-out happens where the triggering write happens:
 * announcement publish, event scheduling (draft → scheduled) and point
 * awards — plus the idempotent reminder command on the scheduler.
 */
class NotificationTest extends TestCase
{
    private User $admin;

    private House $java;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->admin()->create();
        $this->java = House::factory()->create();
    }

    private function studentInHouse(House $house): User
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

        return $user;
    }

    public function test_guests_cannot_open_the_inbox(): void
    {
        $this->getJson('/api/v1/notifications')->assertUnauthorized();
    }

    public function test_the_inbox_only_ever_contains_own_rows(): void
    {
        $mine = $this->studentInHouse($this->java);
        $theirs = $this->studentInHouse($this->java);

        Notification::factory()->of($mine)->create(['title' => 'Yours']);
        $foreign = Notification::factory()->of($theirs)->create(['title' => 'Theirs']);

        Sanctum::actingAs($mine);
        $this->getJson('/api/v1/notifications')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertSee('Yours')
            ->assertDontSee('Theirs');

        // Direct access to someone else's row is refused — even for admins.
        $this->getJson("/api/v1/notifications/{$foreign->id}")->assertForbidden();
        $this->patchJson("/api/v1/notifications/{$foreign->id}", ['read' => true])->assertForbidden();

        Sanctum::actingAs($this->admin);
        $this->getJson('/api/v1/notifications')->assertOk()->assertJsonPath('meta.total', 0);
    }

    public function test_marking_read_is_idempotent_and_unread_filter_works(): void
    {
        $user = $this->studentInHouse($this->java);
        $notification = Notification::factory()->of($user)->create();

        Sanctum::actingAs($user);
        $this->getJson('/api/v1/notifications?unread=1')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('meta.unread_count', 1);

        $this->patchJson("/api/v1/notifications/{$notification->id}", ['read' => true])
            ->assertOk()
            ->assertJsonPath('data.is_read', true);

        $first = $notification->fresh()->read_at;
        $this->patchJson("/api/v1/notifications/{$notification->id}", ['read' => true])->assertOk();
        $this->assertSame($first->toIso8601String(), $notification->fresh()->read_at->toIso8601String());

        $this->getJson('/api/v1/notifications?unread=1')->assertOk()->assertJsonPath('meta.total', 0);
    }

    public function test_notifications_cannot_be_marked_unread(): void
    {
        $user = $this->studentInHouse($this->java);
        $notification = Notification::factory()->of($user)->read()->create();

        Sanctum::actingAs($user);
        $this->patchJson("/api/v1/notifications/{$notification->id}", ['read' => false])
            ->assertStatus(400);

        $this->assertNotNull($notification->fresh()->read_at);
    }

    public function test_mark_all_read_sweeps_the_callers_inbox_only(): void
    {
        $mine = $this->studentInHouse($this->java);
        $theirs = $this->studentInHouse($this->java);
        Notification::factory()->of($mine)->count(2)->create();
        $otherInbox = Notification::factory()->of($theirs)->count(2)->create();

        Sanctum::actingAs($mine);
        $this->postJson('/api/v1/notifications/mark-all-read')
            ->assertOk()
            ->assertJsonPath('data.marked_read', 2);

        $this->assertSame(0, Notification::where('user_id', $mine->id)->whereNull('read_at')->count());
        $this->assertSame(2, Notification::whereIn('id', $otherInbox->pluck('id'))->whereNull('read_at')->count());
    }

    public function test_scheduling_an_event_notifies_the_invited_houses(): void
    {
        $student = $this->studentInHouse($this->java);
        $otherHouse = House::factory()->create();
        $outsider = $this->studentInHouse($otherHouse);

        $event = Event::factory()->create(['status' => 'draft', 'created_by' => $this->admin->id]);
        $event->houses()->sync([$this->java->id]);

        Sanctum::actingAs($this->admin);
        $this->patchJson("/api/v1/events/{$event->id}/status", ['status' => 'scheduled'])->assertOk();

        $this->assertDatabaseHas('notifications', [
            'user_id' => $student->id,
            'type' => NotificationType::EventCreated->value,
            'event_id' => $event->id,
        ]);
        $this->assertSame(
            0,
            Notification::where('event_id', $event->id)->where('user_id', $outsider->id)->count()
        );
    }

    public function test_awarding_points_notifies_the_house_audience(): void
    {
        $student = $this->studentInHouse($this->java);
        $rule = PointRule::factory()->create(['created_by' => $this->admin->id]);

        Sanctum::actingAs($this->admin);
        $this->postJson('/api/v1/point-awards', [
            'house_id' => $this->java->id,
            'rule_id' => $rule->id,
            'points' => 15,
            'remarks' => 'Debate winners',
        ])->assertCreated();

        $this->assertDatabaseHas('notifications', [
            'user_id' => $student->id,
            'type' => NotificationType::PointsAwarded->value,
            'title' => 'Your house earned 15 points',
        ]);
    }

    public function test_reminder_command_is_idempotent_per_event(): void
    {
        $student = $this->studentInHouse($this->java);
        $event = Event::factory()->create([
            'status' => 'scheduled',
            'created_by' => $this->admin->id,
            'starts_at' => now()->addHours(5),
            'ends_at' => now()->addHours(8),
        ]);
        $event->houses()->sync([$this->java->id]);

        $this->artisan('notifications:event-reminders')->assertSuccessful();
        $after = Notification::where('type', NotificationType::EventReminder->value)
            ->where('event_id', $event->id)
            ->count();
        $this->assertGreaterThan(0, $after);
        $this->assertTrue(
            Notification::where('event_id', $event->id)
                ->where('user_id', $student->id)
                ->where('type', NotificationType::EventReminder->value)
                ->exists()
        );

        // A second tick must not re-remind the same event.
        $this->artisan('notifications:event-reminders')->assertSuccessful();
        $this->assertSame(
            $after,
            Notification::where('type', NotificationType::EventReminder->value)->where('event_id', $event->id)->count()
        );
    }

    public function test_reminders_skip_distant_events(): void
    {
        Event::factory()->create([
            'status' => 'scheduled',
            'created_by' => $this->admin->id,
            'starts_at' => now()->addDays(6),
            'ends_at' => now()->addDays(6)->addHours(3),
        ]);

        $this->artisan('notifications:event-reminders')->assertSuccessful();

        $this->assertSame(0, Notification::where('type', NotificationType::EventReminder->value)->count());
    }

    public function test_the_type_filter_narrows_the_inbox(): void
    {
        $user = $this->studentInHouse($this->java);
        Notification::factory()->of($user)->announcement('An announced thing')->create();
        Notification::factory()->of($user)->create(['type' => NotificationType::EventReminder, 'title' => 'Reminder thing']);

        Sanctum::actingAs($user);
        $this->getJson('/api/v1/notifications?type=announcement')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.type', 'announcement');
    }
}

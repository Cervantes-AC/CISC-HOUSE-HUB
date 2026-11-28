<?php

namespace Tests\Feature\Api\Announcements;

use App\Enums\NotificationType;
use App\Enums\UserRole;
use App\Models\Announcement;
use App\Models\AuditLog;
use App\Models\House;
use App\Models\HouseAssignment;
use App\Models\Notification;
use App\Models\Student;
use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Announcements (Module 9, backend.md §4.9). Lifecycle is draft → publish
 * → archive with audit on every write; the feed is audience-filtered
 * (general for everyone, house-pinned for that house's members) and
 * publishing fans out in-app notifications to the derived audience.
 */
class AnnouncementTest extends TestCase
{
    private User $admin;

    private House $java;

    private House $perl;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->admin()->create();
        $this->java = House::factory()->create();
        $this->perl = House::factory()->create();
    }

    private function officerOf(House $house): User
    {
        return User::factory()->houseOfficer()->create(['officer_house_id' => $house->id]);
    }

    /** @return array{0: User, 1: Student} */
    private function studentInHouse(House $house): array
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

    public function test_guests_cannot_see_the_feed(): void
    {
        $this->getJson('/api/v1/announcements')->assertUnauthorized();
    }

    public function test_drafts_are_only_visible_to_admins_and_their_author(): void
    {
        $officer = $this->officerOf($this->java);
        $draft = Announcement::factory()->forHouse($this->java->id)->create(['author_id' => $officer->id]);

        Sanctum::actingAs($draft->author);
        $this->getJson("/api/v1/announcements/{$draft->id}")->assertOk()->assertJsonPath('data.is_draft', true);

        Sanctum::actingAs($this->admin);
        $this->getJson("/api/v1/announcements/{$draft->id}")->assertOk();

        $student = $this->studentInHouse($this->java)[0];
        Sanctum::actingAs($student);
        $this->getJson("/api/v1/announcements/{$draft->id}")->assertForbidden();
        $this->getJson('/api/v1/announcements')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_students_only_see_general_and_their_own_house_announcements(): void
    {
        [$student] = $this->studentInHouse($this->java);

        Announcement::factory()->published()->create(['title' => 'General']);
        Announcement::factory()->published()->forHouse($this->java->id)->create(['title' => 'Java only']);
        Announcement::factory()->published()->forHouse($this->perl->id)->create(['title' => 'Perl only']);

        Sanctum::actingAs($student);
        $this->getJson('/api/v1/announcements')
            ->assertOk()
            ->assertJsonPath('meta.total', 2)
            ->assertSee('Java only')
            ->assertDontSee('Perl only');
    }

    public function test_archived_and_expired_items_leave_the_active_feed(): void
    {
        Announcement::factory()->archived()->create(['title' => 'Old news']);

        Sanctum::actingAs($this->admin);
        $this->getJson('/api/v1/announcements')->assertOk()->assertJsonPath('meta.total', 0);
        $this->getJson('/api/v1/announcements?status=archived')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.is_archived', true);
    }

    public function test_admin_creates_a_draft_and_it_is_audited(): void
    {
        Sanctum::actingAs($this->admin);
        $this->postJson('/api/v1/announcements', [
            'title' => 'House week',
            'body' => 'Schedule details next Monday.',
            'is_pinned' => true,
        ])->assertCreated()
            ->assertJsonPath('data.is_draft', true)
            ->assertJsonPath('data.is_pinned', true)
            ->assertJsonPath('data.author_id', (int) $this->admin->id);

        $announcement = Announcement::firstWhere('title', 'House week');
        $this->assertNotNull($announcement);
        $this->assertNull($announcement->published_at);

        $audit = AuditLog::where('action', 'announcement.create')->first();
        $this->assertNotNull($audit);
        $this->assertSame((int) $announcement->id, $audit->entity_id);
    }

    public function test_officers_can_only_create_for_their_own_house(): void
    {
        $officer = $this->officerOf($this->java);
        Sanctum::actingAs($officer);

        $this->postJson('/api/v1/announcements', [
            'title' => 'Java meet', 'body' => 'Gather at the gym.', 'house_id' => $this->java->id,
        ])->assertCreated();

        $this->postJson('/api/v1/announcements', [
            'title' => 'Perl meet', 'body' => 'Somewhere else.', 'house_id' => $this->perl->id,
        ])->assertForbidden();

        // General (null house) is an admin prerogative — validation 422.
        $this->postJson('/api/v1/announcements', [
            'title' => 'Everyone', 'body' => 'General call.',
        ])->assertStatus(422)->assertJsonValidationErrors('house_id');
    }

    public function test_students_and_faculty_cannot_create(): void
    {
        $payload = ['title' => 'Nope', 'body' => 'Try harder.', 'house_id' => $this->java->id];

        Sanctum::actingAs($this->studentInHouse($this->java)[0]);
        $this->postJson('/api/v1/announcements', $payload)->assertForbidden();

        Sanctum::actingAs(User::factory()->faculty()->create());
        $this->postJson('/api/v1/announcements', $payload)->assertForbidden();
    }

    public function test_publishing_stamps_the_feed_and_fans_out_notifications(): void
    {
        [$student] = $this->studentInHouse($this->java);
        $officer = $this->officerOf($this->java);
        $announcement = Announcement::factory()->forHouse($this->java->id)
            ->create(['author_id' => $this->admin->id, 'title' => 'Jump in']);

        Sanctum::actingAs($this->admin);
        $this->postJson("/api/v1/announcements/{$announcement->id}/publish")
            ->assertOk()
            ->assertJsonPath('data.is_active', true);

        // Audience: admins + this house's officer and students — nobody else.
        foreach ([$this->admin, $officer, $student] as $recipient) {
            $this->assertDatabaseHas('notifications', [
                'user_id' => $recipient->id,
                'type' => NotificationType::Announcement->value,
                'announcement_id' => $announcement->id,
            ]);
        }
        $outsider = $this->studentInHouse($this->perl)[0];
        $this->assertSame(
            0,
            Notification::where('announcement_id', $announcement->id)->where('user_id', $outsider->id)->count()
        );

        $audit = AuditLog::where('action', 'announcement.publish')->first();
        $this->assertNotNull($audit);
        $this->assertSame(3, $audit->new_values['notifications_delivered']);
    }

    public function test_publishing_twice_conflicts(): void
    {
        $announcement = Announcement::factory()->published()->create(['author_id' => $this->admin->id]);

        Sanctum::actingAs($this->admin);
        $this->postJson("/api/v1/announcements/{$announcement->id}/publish")->assertStatus(409);
    }

    public function test_archiving_expires_without_deleting_and_drafts_cannot_be_archived(): void
    {
        $live = Announcement::factory()->published()->create(['author_id' => $this->admin->id]);
        $draft = Announcement::factory()->create(['author_id' => $this->admin->id]);

        Sanctum::actingAs($this->admin);
        $this->postJson("/api/v1/announcements/{$draft->id}/archive")->assertStatus(422);

        $this->postJson("/api/v1/announcements/{$live->id}/archive")->assertOk()
            ->assertJsonPath('data.is_archived', true);

        $this->assertDatabaseHas('announcements', ['id' => $live->id]);
        $this->assertDatabaseHas('audit_logs', ['action' => 'announcement.archive', 'entity_id' => $live->id]);
    }

    public function test_editing_respects_authorship_and_house_scope(): void
    {
        $officer = $this->officerOf($this->java);
        $own = Announcement::factory()->published()->forHouse($this->java->id)->create(['author_id' => $officer->id]);
        $general = Announcement::factory()->published()->create(['author_id' => $this->admin->id]);

        Sanctum::actingAs($officer);
        $this->patchJson("/api/v1/announcements/{$own->id}", ['title' => 'Tweaked'])->assertOk();
        $this->patchJson("/api/v1/announcements/{$general->id}", ['title' => 'Hijacked'])->assertForbidden();

        // Officers cannot re-point their announcement to another house.
        $this->patchJson("/api/v1/announcements/{$own->id}", ['house_id' => $this->perl->id])->assertForbidden();
    }

    public function test_admin_can_change_a_house_announcement_to_general(): void
    {
        $announcement = Announcement::factory()->forHouse($this->java->id)
            ->create(['author_id' => $this->admin->id]);

        Sanctum::actingAs($this->admin);
        $this->patchJson("/api/v1/announcements/{$announcement->id}", ['house_id' => null])
            ->assertOk()
            ->assertJsonPath('data.house_id', null);

        $this->assertDatabaseHas('announcements', [
            'id' => $announcement->id,
            'house_id' => null,
        ]);
    }

    public function test_pinned_items_sort_first_in_the_feed(): void
    {
        Announcement::factory()->published()->create(['title' => 'Regular']);
        Announcement::factory()->published()->pinned()->create(['title' => 'Sticky']);

        Sanctum::actingAs($this->admin);
        $this->getJson('/api/v1/announcements')
            ->assertOk()
            ->assertJsonPath('data.0.title', 'Sticky');
    }
}

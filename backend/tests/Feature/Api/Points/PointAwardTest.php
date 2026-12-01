<?php

namespace Tests\Feature\Api\Points;

use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\Event;
use App\Models\House;
use App\Models\PointAward;
use App\Models\PointRule;
use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * The point ledger (Module 5, backend.md §4.5). Awards are recorded with
 * house, amount, reason and source; officers act only within their own
 * house (backend.md §7.2 "only if authorized"); corrections are voids —
 * rows are never edited or deleted (constraints.md §4.6). Every write
 * commits atomically with its audit entry.
 */
class PointAwardTest extends TestCase
{
    private User $admin;

    private House $java;

    private PointRule $rule;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->admin()->create();
        $this->java = House::factory()->create();
        $this->rule = PointRule::factory()->create(['created_by' => $this->admin->id, 'points' => 20]);
    }

    private function officerOf(House $house): User
    {
        return User::factory()->houseOfficer()->create(['officer_house_id' => $house->id]);
    }

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'house_id' => $this->java->id,
            'rule_id' => $this->rule->id,
            'points' => 20,
            'remarks' => 'Won the quiz bowl',
        ], $overrides);
    }

    public function test_admin_awards_points_and_audit_commits_with_the_row(): void
    {
        Sanctum::actingAs($this->admin);
        $this->postJson('/api/v1/point-awards', $this->payload())
            ->assertCreated()
            ->assertJsonPath('data.points', 20)
            ->assertJsonPath('data.house_id', (int) $this->java->id);

        $award = PointAward::firstWhere('remarks', 'Won the quiz bowl');
        $this->assertNotNull($award);
        $this->assertSame((int) $this->admin->id, (int) $award->awarded_by);
        $this->assertNull($award->voided_at);
        $this->assertNotNull($award->awarded_at);

        $audit = AuditLog::where('action', 'point.award')->first();
        $this->assertNotNull($audit);
        $this->assertSame((int) $award->id, $audit->entity_id);
        $this->assertSame(20, $audit->new_values['points']);
    }

    public function test_officer_awards_own_house_but_not_other_houses(): void
    {
        $other = House::factory()->create();
        $officer = $this->officerOf($this->java);

        Sanctum::actingAs($officer);
        $this->postJson('/api/v1/point-awards', $this->payload())->assertCreated();
        $this->postJson('/api/v1/point-awards', $this->payload(['house_id' => $other->id]))
            ->assertForbidden();

        $this->assertSame(1, PointAward::count());
    }

    public function test_faculty_and_students_cannot_award(): void
    {
        foreach ([
            User::factory()->faculty()->create(),
            User::factory()->create(['role' => UserRole::Student]),
        ] as $actor) {
            Sanctum::actingAs($actor);
            $this->postJson('/api/v1/point-awards', $this->payload())->assertForbidden();
        }

        $this->assertSame(0, PointAward::count());
    }

    public function test_award_requires_a_source_event_or_rule(): void
    {
        Sanctum::actingAs($this->admin);
        $this->postJson('/api/v1/point-awards', $this->payload(['rule_id' => null]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['event_id']);
    }

    public function test_award_rejects_inactive_rule(): void
    {
        $inactive = PointRule::factory()->inactive()->create(['created_by' => $this->admin->id]);

        Sanctum::actingAs($this->admin);
        $this->postJson('/api/v1/point-awards', $this->payload(['rule_id' => $inactive->id]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['rule_id']);
    }

    public function test_award_house_must_participate_in_referenced_event(): void
    {
        $event = Event::factory()->create();
        $other = House::factory()->create();
        $event->houses()->sync([$other->id]);

        Sanctum::actingAs($this->admin);
        $this->postJson('/api/v1/point-awards', $this->payload([
            'event_id' => $event->id,
            'rule_id' => null,
        ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['house_id']);

        // With the house actually invited, the same award succeeds.
        $event->houses()->sync([$this->java->id]);
        $this->postJson('/api/v1/point-awards', $this->payload([
            'event_id' => $event->id,
            'rule_id' => null,
        ]))->assertCreated();
    }

    public function test_zero_points_and_missing_remarks_are_rejected(): void
    {
        Sanctum::actingAs($this->admin);
        $this->postJson('/api/v1/point-awards', $this->payload(['points' => 0]))
            ->assertStatus(400)
            ->assertJsonValidationErrors(['points']);
        $this->postJson('/api/v1/point-awards', $this->payload(['remarks' => '']))
            ->assertStatus(400)
            ->assertJsonValidationErrors(['remarks']);
    }

    public function test_negative_awards_record_penalties(): void
    {
        Sanctum::actingAs($this->admin);
        $this->postJson('/api/v1/point-awards', $this->payload(['points' => -5, 'remarks' => 'Misconduct']))
            ->assertCreated()
            ->assertJsonPath('data.points', -5);
    }

    public function test_void_needs_reason_scopes_by_house_and_is_audited(): void
    {
        $officer = $this->officerOf($this->java);
        $award = PointAward::factory()->create([
            'house_id' => $this->java->id,
            'awarded_by' => $officer->id,
            'rule_id' => $this->rule->id,
            'event_id' => null,
        ]);

        // Officer of another house cannot void it.
        Sanctum::actingAs($this->officerOf(House::factory()->create()));
        $this->postJson("/api/v1/point-awards/{$award->id}/void", ['void_reason' => 'Wrong house'])
            ->assertForbidden();

        // The officer who made the award: allowed.
        Sanctum::actingAs($officer);
        $this->postJson("/api/v1/point-awards/{$award->id}/void", [])
            ->assertStatus(400)
            ->assertJsonValidationErrors(['void_reason']);
        $this->postJson("/api/v1/point-awards/{$award->id}/void", ['void_reason' => 'Awarded in error'])
            ->assertOk()
            ->assertJsonPath('data.void_reason', 'Awarded in error');

        $award->refresh();
        $this->assertNotNull($award->voided_at);
        $this->assertNotNull($award->voided_by);

        // Double void conflicts.
        $this->postJson("/api/v1/point-awards/{$award->id}/void", ['void_reason' => 'Again'])
            ->assertStatus(409);

        $audit = AuditLog::where('action', 'point.void')->first();
        $this->assertNotNull($audit);
        $this->assertSame((int) $award->id, $audit->entity_id);
        $this->assertSame('Awarded in error', $audit->new_values['void_reason']);

        // The ledger row still exists — voided, never deleted.
        $this->assertDatabaseHas('point_awards', ['id' => $award->id]);
    }

    public function test_an_officer_cannot_void_an_award_someone_else_made(): void
    {
        $penalty = PointAward::factory()->create([
            'house_id' => $this->java->id,
            'awarded_by' => $this->admin->id,
            'rule_id' => $this->rule->id,
            'event_id' => null,
            'points' => -10,
        ]);

        Sanctum::actingAs($this->officerOf($this->java));
        $this->postJson("/api/v1/point-awards/{$penalty->id}/void", ['void_reason' => 'Disagree'])
            ->assertForbidden();
        $this->assertNull($penalty->refresh()->voided_at);

        // An administrator can still void anything.
        Sanctum::actingAs($this->admin);
        $this->postJson("/api/v1/point-awards/{$penalty->id}/void", ['void_reason' => 'Appeal upheld'])
            ->assertOk();
    }

    public function test_an_officer_cannot_void_their_old_award_after_moving_house(): void
    {
        $officer = $this->officerOf($this->java);
        $award = PointAward::factory()->create([
            'house_id' => $this->java->id,
            'awarded_by' => $officer->id,
            'rule_id' => $this->rule->id,
            'event_id' => null,
        ]);
        $officer->update(['officer_house_id' => House::factory()->create()->id]);

        Sanctum::actingAs($officer);
        $this->postJson("/api/v1/point-awards/{$award->id}/void", ['void_reason' => 'Old'])
            ->assertForbidden();
    }

    public function test_index_filters_and_pagination_cover_the_ledger(): void
    {
        $other = House::factory()->create();
        PointAward::factory()->count(3)->create([
            'house_id' => $this->java->id,
            'awarded_by' => $this->admin->id,
            'rule_id' => $this->rule->id,
            'event_id' => null,
        ]);
        PointAward::factory()->create([
            'house_id' => $other->id,
            'awarded_by' => $this->admin->id,
            'rule_id' => $this->rule->id,
            'event_id' => null,
            'remarks' => 'Other house',
        ]);

        Sanctum::actingAs($this->admin);
        $this->getJson('/api/v1/point-awards?house_id='.$this->java->id)
            ->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('meta.total', 3);

        $this->getJson('/api/v1/point-awards?per_page=2')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.total', 4);

        $this->getJson('/api/v1/point-awards?voided=false')
            ->assertOk()
            ->assertJsonCount(4, 'data');
    }

    public function test_students_can_read_the_ledger(): void
    {
        PointAward::factory()->create([
            'house_id' => $this->java->id,
            'awarded_by' => $this->admin->id,
            'rule_id' => $this->rule->id,
            'event_id' => null,
        ]);

        Sanctum::actingAs(User::factory()->create(['role' => UserRole::Student]));
        $this->getJson('/api/v1/point-awards')
            ->assertOk()
            ->assertJsonCount(1, 'data');
    }
}

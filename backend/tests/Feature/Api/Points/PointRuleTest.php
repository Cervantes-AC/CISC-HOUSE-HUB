<?php

namespace Tests\Feature\Api\Points;

use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\PointRule;
use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Point-rule maintenance (Module 5, backend.md §4.5). Rules are the
 * "approved rules for awarding points": only admins create/edit them,
 * every authenticated role may read them, and retired rules are
 * deactivated rather than deleted (the ledger references them).
 */
class PointRuleTest extends TestCase
{
    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->admin()->create();
    }

    public function test_all_roles_can_list_rules(): void
    {
        PointRule::factory()->create(['created_by' => $this->admin->id]);

        foreach ([
            $this->admin,
            User::factory()->houseOfficer()->create(),
            User::factory()->faculty()->create(),
            User::factory()->create(['role' => UserRole::Student]),
        ] as $actor) {
            Sanctum::actingAs($actor);
            $this->getJson('/api/v1/point-rules')
                ->assertOk()
                ->assertJsonCount(1, 'data');
        }
    }

    public function test_unauthenticated_requests_are_rejected(): void
    {
        $this->getJson('/api/v1/point-rules')->assertUnauthorized();
        $this->postJson('/api/v1/point-rules', [])->assertUnauthorized();
    }

    public function test_non_admins_cannot_create_rules(): void
    {
        $payload = ['name' => 'Spirit week', 'points' => 20];

        foreach ([
            User::factory()->houseOfficer()->create(),
            User::factory()->faculty()->create(),
            User::factory()->create(['role' => UserRole::Student]),
        ] as $actor) {
            Sanctum::actingAs($actor);
            $this->postJson('/api/v1/point-rules', $payload)->assertForbidden();
        }

        $this->assertSame(0, PointRule::count());
    }

    public function test_admin_creates_rule_and_audit_commits_with_it(): void
    {
        Sanctum::actingAs($this->admin);
        $this->postJson('/api/v1/point-rules', [
            'name' => 'Community service',
            'description' => 'Approved outreach activity',
            'points' => 25,
        ])->assertCreated()->assertJsonPath('data.name', 'Community service');

        $rule = PointRule::firstWhere('name', 'Community service');
        $this->assertNotNull($rule);
        $this->assertTrue($rule->is_active);
        $this->assertSame((int) $this->admin->id, (int) $rule->created_by);

        $audit = AuditLog::where('action', 'point_rule.create')->first();
        $this->assertNotNull($audit);
        $this->assertSame((int) $rule->id, $audit->entity_id);
        $this->assertSame(25, $audit->new_values['points']);
    }

    public function test_zero_points_and_duplicate_names_are_rejected(): void
    {
        $existing = PointRule::factory()->create(['created_by' => $this->admin->id]);

        Sanctum::actingAs($this->admin);
        $this->postJson('/api/v1/point-rules', ['name' => 'Penalty', 'points' => 0])
            ->assertStatus(400)
            ->assertJsonValidationErrors(['points']);
        $this->postJson('/api/v1/point-rules', ['name' => $existing->name, 'points' => 10])
            ->assertStatus(409)
            ->assertJsonValidationErrors(['name']);
    }

    public function test_admin_updates_and_deactivates_rule_with_audit(): void
    {
        $rule = PointRule::factory()->create(['created_by' => $this->admin->id, 'points' => 10]);

        Sanctum::actingAs($this->admin);
        $this->patchJson("/api/v1/point-rules/{$rule->id}", [
            'points' => 15,
            'is_active' => false,
        ])->assertOk()->assertJsonPath('data.points', 15);

        $rule->refresh();
        $this->assertSame(15, $rule->points);
        $this->assertFalse($rule->is_active);

        $audit = AuditLog::where('action', 'point_rule.update')->first();
        $this->assertNotNull($audit);
        $this->assertSame((int) $rule->id, $audit->entity_id);
        $this->assertSame(10, $audit->old_values['points']);
        $this->assertSame(15, $audit->new_values['points']);
    }

    public function test_officer_cannot_update_rules(): void
    {
        $rule = PointRule::factory()->create(['created_by' => $this->admin->id]);

        Sanctum::actingAs(User::factory()->houseOfficer()->create());
        $this->patchJson("/api/v1/point-rules/{$rule->id}", ['points' => 99])
            ->assertForbidden();

        $this->assertNotSame(99, $rule->refresh()->points);
    }
}

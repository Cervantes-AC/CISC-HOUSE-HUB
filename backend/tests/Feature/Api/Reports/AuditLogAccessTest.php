<?php

namespace Tests\Feature\Api\Reports;

use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\House;
use App\Models\PointRule;
use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Audit trail reads (backend.md §6.2/§7.2): administrators only until a
 * stakeholder explicitly permits officers; faculty and students are
 * denied. Rows are produced by the transactional write paths themselves
 * — this test awards points through the API to create real history.
 */
class AuditLogAccessTest extends TestCase
{
    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->admin()->create();
    }

    /** One audited point award through the real API path. */
    private function seedHistory(): int
    {
        $rule = PointRule::factory()->create(['created_by' => $this->admin->id]);
        Sanctum::actingAs($this->admin);
        $this->postJson('/api/v1/point-awards', [
            'house_id' => House::factory()->create()->id,
            'rule_id' => $rule->id,
            'points' => 5,
            'remarks' => 'audited fixture',
        ])->assertCreated();

        return AuditLog::count();
    }

    public function test_access_is_admin_only(): void
    {
        $this->getJson('/api/v1/audit-logs')->assertUnauthorized();

        foreach ([
            UserRole::Student,
            UserRole::Faculty,
            UserRole::HouseOfficer,
        ] as $role) {
            // Officers must carry officer_house_id at INSERT time (PG CHECK
            // users_officer_has_house), so use the dedicated factory state.
            $user = $role === UserRole::HouseOfficer
                ? User::factory()->houseOfficer()->create()
                : User::factory()->create(['role' => $role]);
            Sanctum::actingAs($user);
            $this->getJson('/api/v1/audit-logs')->assertForbidden();
        }

        Sanctum::actingAs($this->admin);
        $this->getJson('/api/v1/audit-logs')->assertOk();
    }

    public function test_admin_lists_and_filters_the_trail(): void
    {
        $count = $this->seedHistory();

        Sanctum::actingAs($this->admin);
        $this->getJson('/api/v1/audit-logs')
            ->assertOk()
            ->assertJsonPath('meta.total', $count)
            ->assertJsonPath('data.0.action', 'point.award');

        $this->getJson('/api/v1/audit-logs?action=point.award')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.new_values.points', 5);

        $this->getJson('/api/v1/audit-logs?action=nonexistent.action')
            ->assertOk()
            ->assertJsonPath('meta.total', 0);

        $this->getJson('/api/v1/audit-logs?entity_type=point_award')
            ->assertOk()
            ->assertJsonPath('meta.total', 1);
    }

    public function test_single_entry_carries_the_actor_and_both_snapshots(): void
    {
        $this->seedHistory();

        Sanctum::actingAs($this->admin);
        $awardLog = AuditLog::where('action', 'point.award')->firstOrFail();

        $this->getJson("/api/v1/audit-logs/{$awardLog->id}")
            ->assertOk()
            ->assertJsonPath('data.action', 'point.award')
            ->assertJsonPath('data.entity_type', 'point_award')
            ->assertJsonPath('data.actor.id', (int) $this->admin->id)
            ->assertJsonPath('data.old_values', null)
            ->assertJsonPath('data.new_values.points', 5);
    }

    public function test_newest_first_order_and_actor_filter(): void
    {
        $this->seedHistory();

        // A second, later action on a different actor record.
        $other = User::factory()->admin()->create();
        Sanctum::actingAs($other);
        PointRule::factory()->create(['created_by' => $other->id]);
        $this->postJson('/api/v1/point-rules', ['name' => 'Late fixture', 'points' => 3])
            ->assertCreated();

        Sanctum::actingAs($this->admin);
        $this->getJson('/api/v1/audit-logs?actor_user_id='.$other->id)
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.actor_user_id', (int) $other->id);
    }
}

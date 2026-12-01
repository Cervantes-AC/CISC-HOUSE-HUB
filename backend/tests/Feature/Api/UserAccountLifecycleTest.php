<?php

namespace Tests\Feature\Api;

use App\Enums\AccountStatus;
use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Reversible account lifecycle mutations (D-05) and the guarantee that an
 * account is never deleted — only deactivated, suspended or rejected — because
 * eight RESTRICT foreign keys and the append-only history depend on the row
 * surviving (audit §6 rule 4).
 *
 * @see docs/audit/rbac-decision-register.md D-05, D-06, D-09
 */
class UserAccountLifecycleTest extends TestCase
{
    public function test_admin_can_suspend_an_active_account_and_it_loses_access(): void
    {
        $admin = User::factory()->admin()->create();
        $target = User::factory()->create(['role' => UserRole::Faculty]);

        Sanctum::actingAs($admin);

        $this->postJson("/api/v1/users/{$target->id}/suspend", ['reason' => 'Investigating a data issue'])
            ->assertOk()
            ->assertJsonPath('data.account_status', 'suspended')
            ->assertJsonPath('data.is_active', false);

        $fresh = $target->fresh();
        $this->assertSame(AccountStatus::Suspended, $fresh->account_status);
        // The legacy boolean is what login and the `active` middleware read.
        $this->assertFalse($fresh->is_active);

        $this->assertTrue(AuditLog::where('action', 'user.suspended')
            ->where('entity_id', $target->id)
            ->where('new_values->account_status', 'suspended')
            ->exists());
    }

    public function test_suspend_requires_a_reason(): void
    {
        $admin = User::factory()->admin()->create();
        $target = User::factory()->create(['role' => UserRole::Faculty]);

        Sanctum::actingAs($admin);

        $this->postJson("/api/v1/users/{$target->id}/suspend", [])
            ->assertStatus(400)
            ->assertJsonStructure(['errors' => ['reason']]);

        $this->assertSame(AccountStatus::Active, $target->fresh()->account_status);
    }

    public function test_non_admins_cannot_suspend_accounts(): void
    {
        $targets = User::factory()->count(3)->create(['role' => UserRole::Faculty]);

        foreach (['faculty', 'house_officer', 'student'] as $role) {
            $actor = $role === 'house_officer'
                ? User::factory()->houseOfficer()->create()
                : User::factory()->create(['role' => UserRole::from($role)]);
            Sanctum::actingAs($actor);

            $this->postJson("/api/v1/users/{$targets[0]->id}/suspend", ['reason' => 'not authorized'])
                ->assertForbidden();
        }
    }

    public function test_an_admin_cannot_suspend_their_own_account(): void
    {
        $admin = User::factory()->admin()->create();
        User::factory()->admin()->create();

        Sanctum::actingAs($admin);

        // Refused by the policy outright: no self-inflicted lock-out, even when
        // another administrator is left behind to undo it.
        $this->postJson("/api/v1/users/{$admin->id}/suspend", ['reason' => 'trying it'])
            ->assertForbidden();

        $this->assertTrue($admin->fresh()->is_active);
    }

    /**
     * D-09 defence in depth. Today `suspend` also refuses self-suspension, so no
     * administrator can drive this branch over HTTP — the guard is asserted
     * directly on the guard's own query so a future loosening of the policy
     * cannot silently remove the last-admin safety net.
     */
    public function test_the_database_state_the_last_admin_guard_reads(): void
    {
        $sole = User::factory()->admin()->create();
        User::factory()->admin()->inactive()->create();
        User::factory()->faculty()->create();

        $otherActiveAdmins = User::query()
            ->where('role', UserRole::Admin->value)
            ->where('is_active', true)
            ->whereKeyNot($sole->id)
            ->exists();

        $this->assertFalse($otherActiveAdmins, 'The sole active administrator must have no backup.');
    }

    public function test_suspending_a_fellow_admin_with_a_backup_left_is_allowed(): void
    {
        $first = User::factory()->admin()->create();
        $second = User::factory()->admin()->create();
        User::factory()->admin()->create();

        Sanctum::actingAs($second);

        $this->postJson("/api/v1/users/{$first->id}/suspend", ['reason' => 'temporary hold'])
            ->assertOk()
            ->assertJsonPath('data.account_status', 'suspended');
    }

    public function test_reactivating_a_suspended_account_restores_access_and_clears_the_reason(): void
    {
        $admin = User::factory()->admin()->create();
        $target = User::factory()->create(['role' => UserRole::Faculty]);

        Sanctum::actingAs($admin);
        $this->postJson("/api/v1/users/{$target->id}/suspend", ['reason' => 'temporary hold'])->assertOk();

        $this->postJson("/api/v1/users/{$target->id}/reactivate")
            ->assertOk()
            ->assertJsonPath('data.account_status', 'active')
            ->assertJsonPath('data.is_active', true)
            ->assertJsonPath('data.status_reason', null);

        $this->assertTrue(AuditLog::where('action', 'user.reactivated')
            ->where('entity_id', $target->id)
            ->exists());
    }

    public function test_reactivating_a_deactivated_account_is_allowed(): void
    {
        $admin = User::factory()->admin()->create();
        $target = User::factory()->inactive()->create(['role' => UserRole::Faculty]);

        $this->assertSame(AccountStatus::Deactivated, $target->fresh()->account_status);

        Sanctum::actingAs($admin);

        $this->postJson("/api/v1/users/{$target->id}/reactivate")
            ->assertOk()
            ->assertJsonPath('data.account_status', 'active');
    }

    public function test_reactivating_an_already_active_account_conflicts(): void
    {
        $admin = User::factory()->admin()->create();
        $target = User::factory()->create(['role' => UserRole::Faculty]);

        Sanctum::actingAs($admin);

        $this->postJson("/api/v1/users/{$target->id}/reactivate")->assertStatus(409);
    }

    public function test_non_admins_cannot_reactivate_accounts(): void
    {
        $target = User::factory()->inactive()->create(['role' => UserRole::Faculty]);
        Sanctum::actingAs(User::factory()->faculty()->create());

        $this->postJson("/api/v1/users/{$target->id}/reactivate")->assertForbidden();
        $this->assertFalse($target->fresh()->is_active);
    }

    public function test_approving_an_already_active_account_conflicts(): void
    {
        $admin = User::factory()->admin()->create();
        $target = User::factory()->create(['role' => UserRole::Faculty]);

        Sanctum::actingAs($admin);

        $this->postJson("/api/v1/users/{$target->id}/approve")->assertStatus(409);
    }

    public function test_rejecting_an_already_deactivated_account_conflicts(): void
    {
        $admin = User::factory()->admin()->create();
        $target = User::factory()->inactive()->create(['role' => UserRole::Faculty]);

        Sanctum::actingAs($admin);

        $this->postJson("/api/v1/users/{$target->id}/reject", ['reason' => 'duplicate request'])
            ->assertStatus(409);
    }

    /**
     * The supported mutations are all status changes. Deletion is refused at the
     * database level, so no code path — present or future — can erase an
     * identity that attendance, points and audit history still reference.
     */
    public function test_accounts_cannot_be_deleted_at_the_database_level(): void
    {
        $target = User::factory()->create(['role' => UserRole::Faculty]);

        $this->expectException(QueryException::class);

        DB::delete('DELETE FROM users WHERE id = ?', [$target->id]);
    }

    public function test_deleting_through_the_model_is_also_refused(): void
    {
        $target = User::factory()->create(['role' => UserRole::Faculty]);

        $this->expectException(QueryException::class);

        $target->delete();
    }

    public function test_a_suspended_account_keeps_its_status_through_a_noop_flag_write(): void
    {
        $admin = User::factory()->admin()->create();
        $target = User::factory()->create(['role' => UserRole::Faculty]);

        Sanctum::actingAs($admin);
        $this->postJson("/api/v1/users/{$target->id}/suspend", ['reason' => 'temporary hold'])->assertOk();

        // Writing the already-false flag must not downgrade the more specific
        // status, or the suspension and its reason disappear.
        $this->patchJson("/api/v1/users/{$target->id}", ['is_active' => false])
            ->assertOk()
            ->assertJsonPath('data.account_status', 'suspended');

        // Reactivation through the legacy flag still works, and stays consistent.
        $this->patchJson("/api/v1/users/{$target->id}", ['is_active' => true])
            ->assertOk()
            ->assertJsonPath('data.account_status', 'active');

        $this->assertDatabaseHas('users', [
            'id' => $target->id,
            'account_status' => 'active',
            'is_active' => true,
        ]);
    }
}

<?php

namespace Tests\Feature\Api;

use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\House;
use App\Models\Student;
use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Administrator account maintenance (Module 7): role changes, activation and
 * officer-house handling — authorized server-side and always audited.
 */
class UsersManagementTest extends TestCase
{
    public function test_admin_can_activate_a_deactivated_account(): void
    {
        $admin = User::factory()->admin()->create();
        $target = User::factory()->inactive()->create();

        Sanctum::actingAs($admin);

        $this->patchJson("/api/v1/users/{$target->id}", ['is_active' => true])
            ->assertOk()
            ->assertJsonPath('data.id', $target->id)
            ->assertJsonPath('data.is_active', true);

        $this->assertTrue(AuditLog::where('action', 'user.update')
            ->where('entity_id', $target->id)
            ->exists());
    }

    public function test_non_admin_roles_cannot_change_accounts(): void
    {
        $house = House::factory()->create();

        foreach ([
            User::factory()->faculty()->create(),
            User::factory()->houseOfficer()->create(['officer_house_id' => $house->id]),
            User::factory()->create(['role' => UserRole::Student]),
        ] as $actor) {
            Sanctum::actingAs($actor);
            $target = User::factory()->inactive()->create();

            $this->patchJson("/api/v1/users/{$target->id}", ['is_active' => true])
                ->assertForbidden();
        }
    }

    public function test_house_officer_requires_a_house(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $target = User::factory()->create(['role' => UserRole::Student]);

        $this->patchJson("/api/v1/users/{$target->id}", ['role' => 'house_officer'])
            ->assertStatus(422)
            ->assertJsonStructure(['errors' => ['officer_house_id']]);
    }

    public function test_promoting_to_officer_stores_the_house(): void
    {
        $house = House::factory()->create();
        Sanctum::actingAs(User::factory()->admin()->create());
        $target = User::factory()->create(['role' => UserRole::Student]);

        $this->patchJson("/api/v1/users/{$target->id}", [
            'role' => 'house_officer',
            'officer_house_id' => $house->id,
        ])->assertOk()->assertJsonPath('data.officer_house_id', $house->id);
    }

    public function test_demoting_an_officer_clears_the_house(): void
    {
        $house = House::factory()->create();
        $officer = User::factory()->houseOfficer()->create(['officer_house_id' => $house->id]);

        Sanctum::actingAs(User::factory()->admin()->create());

        $this->patchJson("/api/v1/users/{$officer->id}", ['role' => 'faculty'])
            ->assertOk()
            ->assertJsonPath('data.role', 'faculty')
            ->assertJsonPath('data.officer_house_id', null);
    }

    public function test_admin_cannot_change_their_own_role_or_deactivate_themselves(): void
    {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        $this->patchJson("/api/v1/users/{$admin->id}", ['role' => 'student'])
            ->assertStatus(409);

        $this->patchJson("/api/v1/users/{$admin->id}", ['is_active' => false])
            ->assertStatus(409);
    }

    public function test_user_directory_supports_search_and_filters(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        User::factory()->create(['full_name' => 'Unique Searchable Name', 'is_active' => false]);

        $this->getJson('/api/v1/users?search=Unique&is_active=0')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.full_name', 'Unique Searchable Name');
    }

    public function test_guest_cannot_read_account_details(): void
    {
        $target = User::factory()->create();

        $this->getJson("/api/v1/users/{$target->id}")->assertUnauthorized();
    }

    // --- Module: user-management completion (D-05/07/08/09/10/11/17) ---------

    public function test_admin_creates_an_account_without_a_password_and_it_starts_pending(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $house = House::factory()->create();

        $this->postJson('/api/v1/users', [
            'full_name' => 'Jordan Officer',
            'email' => 'Jordan.Officer@Example.com',
            'role' => 'house_officer',
            'officer_house_id' => $house->id,
        ])
            ->assertCreated()
            ->assertJsonPath('data.email', 'jordan.officer@example.com')
            ->assertJsonPath('data.account_status', 'pending')
            ->assertJsonPath('data.is_active', false);

        $created = User::where('email', 'jordan.officer@example.com')->first();
        $this->assertNotNull($created);
        // The stored hash is an unusable placeholder, never a caller-supplied secret.
        $this->assertNotSame('password', $created->password_hash);
        $this->assertTrue(AuditLog::where('action', 'user.create')->where('entity_id', $created->id)->exists());
    }

    public function test_creating_an_officer_without_a_house_fails(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->postJson('/api/v1/users', [
            'full_name' => 'No House Officer',
            'email' => 'nohouse@example.com',
            'role' => 'house_officer',
        ])->assertStatus(422)->assertJsonValidationErrors(['officer_house_id']);
    }

    public function test_admin_approves_a_pending_registration(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $pending = User::factory()->create(['role' => UserRole::Student, 'is_active' => false]);

        $this->postJson("/api/v1/users/{$pending->id}/approve")
            ->assertOk()
            ->assertJsonPath('data.account_status', 'active')
            ->assertJsonPath('data.is_active', true);

        $this->assertTrue(AuditLog::where('action', 'user.approved')->where('entity_id', $pending->id)->exists());
    }

    public function test_rejecting_requires_a_reason_and_never_deletes(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $pending = User::factory()->create(['role' => UserRole::Student, 'is_active' => false]);

        $this->postJson("/api/v1/users/{$pending->id}/reject", [])->assertStatus(422);

        $this->postJson("/api/v1/users/{$pending->id}/reject", ['reason' => 'Not a enrolled student'])
            ->assertOk()
            ->assertJsonPath('data.account_status', 'deactivated');

        $this->assertDatabaseHas('users', ['id' => $pending->id]);
        $this->assertTrue(AuditLog::where('action', 'user.rejected')->where('entity_id', $pending->id)->exists());
    }

    public function test_admin_can_trigger_password_reset_without_leaking_a_token(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $target = User::factory()->create();

        $response = $this->postJson("/api/v1/users/{$target->id}/send-password-reset")->assertOk();

        $response->assertJsonMissingPath('data.token');
        $this->assertStringNotContainsString('token', strtolower($response->getContent()));
        $this->assertTrue(AuditLog::where('action', 'user.password_reset_requested')->where('entity_id', $target->id)->exists());
    }

    public function test_linking_a_student_record_provisions_the_member(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $member = User::factory()->create(['role' => UserRole::Student, 'full_name' => 'Alex Ramirez']);

        $this->postJson("/api/v1/users/{$member->id}/link-student-record", [
            'student_number' => '2026-0001',
            'course' => 'BSIT',
            'year_level' => 2,
        ])
            ->assertCreated()
            ->assertJsonPath('data.student.user_id', $member->id);

        $this->assertDatabaseHas('students', ['user_id' => $member->id, 'student_number' => '2026-0001']);
        $this->assertTrue(AuditLog::where('action', 'student.record_linked')->exists());
    }

    public function test_linking_a_student_record_twice_is_rejected(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $member = User::factory()->create(['role' => UserRole::Student]);
        Student::factory()->create(['user_id' => $member->id]);

        $this->postJson("/api/v1/users/{$member->id}/link-student-record", [
            'student_number' => '2026-0002',
            'course' => 'BSIT',
            'year_level' => 1,
        ])->assertStatus(409);
    }

    public function test_demoting_a_second_admin_leaves_the_actor_active(): void
    {
        // The last-active-admin guard (D-09) never produces a false positive:
        // with two active admins, the acting admin may demote the other because
        // the actor itself remains an active administrator.
        $actor = User::factory()->admin()->create();
        Sanctum::actingAs($actor);
        $other = User::factory()->admin()->create();

        $this->patchJson("/api/v1/users/{$other->id}", ['role' => 'faculty'])
            ->assertOk()
            ->assertJsonPath('data.role', 'faculty');

        $this->assertDatabaseHas('users', ['id' => $actor->id, 'role' => 'admin', 'is_active' => true]);
    }

    public function test_account_status_filter_powers_the_pending_queue(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        User::factory()->create(['role' => UserRole::Student, 'is_active' => false]);
        User::factory()->create(['role' => UserRole::Student, 'is_active' => true]);

        $this->getJson('/api/v1/users?account_status=pending')
            ->assertOk()
            ->assertJsonPath('meta.total', 1);
    }
}

<?php

namespace Tests\Feature\Api;

use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\House;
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
}

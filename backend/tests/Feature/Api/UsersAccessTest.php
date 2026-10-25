<?php

namespace Tests\Feature\Api;

use App\Enums\UserRole;
use App\Models\House;
use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Negative and positive authorization for the admin-only user directory.
 * Every role is exercised server-side (constraints.md §5).
 */
class UsersAccessTest extends TestCase
{
    public function test_admin_can_list_users(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        User::factory()->count(3)->create();

        $this->getJson('/api/v1/users')
            ->assertOk()
            ->assertJsonStructure(['data', 'meta' => ['current_page', 'last_page', 'per_page', 'total']]);
    }

    public function test_non_admin_roles_are_forbidden(): void
    {
        $house = House::factory()->create();

        $roles = [
            'student' => UserRole::Student,
            'faculty' => UserRole::Faculty,
            'house_officer' => UserRole::HouseOfficer,
        ];

        foreach ($roles as $label => $role) {
            $user = User::factory()->create([
                'role' => $role,
                'officer_house_id' => $role === UserRole::HouseOfficer ? $house->id : null,
            ]);

            Sanctum::actingAs($user);

            $this->getJson('/api/v1/users')->assertForbidden();
        }
    }

    public function test_guest_is_unauthenticated(): void
    {
        $this->getJson('/api/v1/users')->assertUnauthorized();
    }

    public function test_listing_is_paginated_and_capped(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        User::factory()->count(4)->create();

        $this->getJson('/api/v1/users?per_page=2')
            ->assertOk()
            ->assertJsonPath('meta.per_page', 2)
            ->assertJsonCount(2, 'data');
    }

    // D-12: `view` is tightened to admin-or-self, closing the IDOR-shaped hole
    // where any house officer could fetch any single account by id.
    public function test_house_officer_cannot_read_another_account(): void
    {
        $officer = User::factory()->houseOfficer()->create();
        $target = User::factory()->create();

        Sanctum::actingAs($officer);
        $this->getJson("/api/v1/users/{$target->id}")->assertForbidden();
    }

    public function test_faculty_and_student_cannot_read_another_account(): void
    {
        $target = User::factory()->create();

        foreach ([
            User::factory()->faculty()->create(),
            User::factory()->create(['role' => UserRole::Student]),
        ] as $actor) {
            Sanctum::actingAs($actor);
            $this->getJson("/api/v1/users/{$target->id}")->assertForbidden();
        }
    }

    public function test_a_user_can_read_their_own_account(): void
    {
        $self = User::factory()->create(['role' => UserRole::Student]);
        Sanctum::actingAs($self);

        $this->getJson("/api/v1/users/{$self->id}")
            ->assertOk()
            ->assertJsonPath('data.id', $self->id);
    }
}

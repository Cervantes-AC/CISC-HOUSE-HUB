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
}

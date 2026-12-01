<?php

namespace Tests\Feature\Api\Houses;

use App\Models\House;
use App\Models\HouseAssignment;
use App\Models\Student;
use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Access + CRUD behaviour for houses (HousePolicy). Any authenticated user may
 * read the roster; only admins mutate it. Deletion is refused while assignment
 * history exists (the schema's FK would reject it anyway).
 */
class HouseManagementTest extends TestCase
{
    public function test_guest_is_unauthenticated(): void
    {
        $this->getJson('/api/v1/houses')->assertUnauthorized();
    }

    public function test_any_authenticated_user_can_read_the_roster(): void
    {
        House::factory()->create();

        foreach (['faculty', 'houseOfficer', 'admin'] as $state) {
            Sanctum::actingAs(User::factory()->{$state}()->create());
            $this->getJson('/api/v1/houses')->assertOk();
        }

        Sanctum::actingAs(User::factory()->create()); // student role default
        $this->getJson('/api/v1/houses')->assertOk();
    }

    public function test_non_admins_cannot_create_a_house(): void
    {
        $payload = ['name' => 'Cobol', 'color_hex' => '#123456'];

        foreach (['faculty', 'houseOfficer'] as $state) {
            Sanctum::actingAs(User::factory()->{$state}()->create());
            $this->postJson('/api/v1/houses', $payload)->assertForbidden();
        }
    }

    public function test_admin_can_create_a_house_with_a_valid_color(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->postJson('/api/v1/houses', [
            'name' => 'Cobol',
            'color_hex' => '#0A1B2C',
            'motto' => 'Legacy strength',
        ])->assertCreated()->assertJsonPath('data.color_hex', '#0A1B2C');

        $this->assertDatabaseHas('audit_logs', ['action' => 'house.create', 'entity_type' => 'house']);
    }

    public function test_invalid_color_hex_is_rejected(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->postJson('/api/v1/houses', ['name' => 'Nonsense', 'color_hex' => 'purple'])
            ->assertStatus(400)
            ->assertJsonValidationErrors('color_hex');
    }

    public function test_duplicate_house_name_is_rejected(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        House::factory()->create(['name' => 'Java']);

        $this->postJson('/api/v1/houses', ['name' => 'Java', 'color_hex' => '#ABCDEF'])
            ->assertStatus(409)
            ->assertJsonValidationErrors('name');
    }

    public function test_a_house_with_history_cannot_be_deleted(): void
    {
        Sanctum::actingAs($admin = User::factory()->admin()->create());

        $house = House::factory()->create();
        $student = Student::factory()->create();
        HouseAssignment::create([
            'student_id' => $student->id,
            'house_id' => $house->id,
            'assigned_by' => $admin->id,
            'assigned_at' => now(),
        ]);

        $this->deleteJson("/api/v1/houses/{$house->id}")->assertStatus(409);
        $this->assertDatabaseHas('houses', ['id' => $house->id]);
    }

    public function test_an_unused_house_can_be_deleted(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $house = House::factory()->create();

        $this->deleteJson("/api/v1/houses/{$house->id}")->assertNoContent();
        $this->assertDatabaseMissing('houses', ['id' => $house->id]);
    }
}

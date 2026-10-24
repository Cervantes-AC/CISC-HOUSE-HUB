<?php

namespace Tests\Feature\Api\Students;

use App\Enums\UserRole;
use App\Models\House;
use App\Models\HouseAssignment;
use App\Models\Student;
use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Per-role authorization for student records (StudentPolicy). Reads are scoped,
 * writes are administrator-only — enforced server-side with negative tests for
 * every non-admin role (constraints.md §5, coding-standards §8).
 */
class StudentAccessTest extends TestCase
{
    private function assignTo(Student $student, House $house, User $by): HouseAssignment
    {
        return HouseAssignment::create([
            'student_id' => $student->id,
            'house_id' => $house->id,
            'assigned_by' => $by->id,
            'assigned_at' => now(),
            'ended_at' => null,
        ]);
    }

    public function test_guest_is_unauthenticated(): void
    {
        $this->getJson('/api/v1/students')->assertUnauthorized();
    }

    public function test_admin_faculty_and_officer_can_list_students(): void
    {
        $actors = [
            'admin' => User::factory()->admin()->create(),
            'faculty' => User::factory()->faculty()->create(),
            'officer' => User::factory()->houseOfficer()->create(),
        ];

        foreach ($actors as $label => $actor) {
            Sanctum::actingAs($actor);
            $this->withHeaders(['X-Role' => $label])
                ->getJson('/api/v1/students')
                ->assertOk();
        }
    }

    public function test_student_role_cannot_list_students(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => UserRole::Student]));

        $this->getJson('/api/v1/students')->assertForbidden();
    }

    public function test_officer_sees_only_students_in_their_own_house(): void
    {
        $officer = User::factory()->houseOfficer()->create();
        $ownHouse = House::find($officer->officer_house_id);
        $otherHouse = House::factory()->create();
        $admin = User::factory()->admin()->create();

        $insider = Student::factory()->create();
        $this->assignTo($insider, $ownHouse, $admin);

        $outsider = Student::factory()->create();
        $this->assignTo($outsider, $otherHouse, $admin);

        Sanctum::actingAs($officer);

        $this->getJson("/api/v1/students/{$insider->id}")->assertOk();
        $this->getJson("/api/v1/students/{$outsider->id}")->assertForbidden();
    }

    public function test_only_admin_can_create_a_student(): void
    {
        $payload = [
            'student_number' => '2026000123',
            'first_name' => 'Ada',
            'last_name' => 'Lovelace',
            'course' => 'BSCS',
            'year_level' => 3,
        ];

        $nonAdmins = [
            User::factory()->houseOfficer()->create(),
            User::factory()->faculty()->create(),
            User::factory()->create(['role' => UserRole::Student]),
        ];

        foreach ($nonAdmins as $actor) {
            Sanctum::actingAs($actor);
            $this->postJson('/api/v1/students', $payload)->assertForbidden();
        }

        Sanctum::actingAs(User::factory()->admin()->create());
        $this->postJson('/api/v1/students', $payload)->assertCreated();
    }

    public function test_only_admin_can_deactivate_a_student(): void
    {
        $student = Student::factory()->create();

        Sanctum::actingAs(User::factory()->faculty()->create());
        $this->deleteJson("/api/v1/students/{$student->id}")->assertForbidden();

        Sanctum::actingAs(User::factory()->admin()->create());
        $this->deleteJson("/api/v1/students/{$student->id}")->assertOk();
    }
}

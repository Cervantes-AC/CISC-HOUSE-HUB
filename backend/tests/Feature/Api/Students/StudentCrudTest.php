<?php

namespace Tests\Feature\Api\Students;

use App\Models\Student;
use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Happy-path and validation behaviour of the student CRUD endpoints, including
 * the deactivate/never-hard-delete rule and its audit trail.
 */
class StudentCrudTest extends TestCase
{
    private function admin(): User
    {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        return $admin;
    }

    public function test_admin_can_create_a_student_and_it_is_audited(): void
    {
        $this->admin();

        $response = $this->postJson('/api/v1/students', [
            'student_number' => '2026111111',
            'first_name' => 'Grace',
            'middle_name' => 'Brewster',
            'last_name' => 'Hopper',
            'course' => 'BSIT',
            'year_level' => 2,
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.student_number', '2026111111')
            ->assertJsonPath('data.full_name', 'Grace Brewster Hopper');

        $this->assertDatabaseHas('students', [
            'student_number' => '2026111111',
            'is_active' => true,
        ]);
        $this->assertDatabaseHas('audit_logs', ['action' => 'student.create', 'entity_type' => 'student']);
    }

    public function test_year_level_is_validated_against_schema_bounds(): void
    {
        $this->admin();

        $this->postJson('/api/v1/students', [
            'student_number' => '2026222222',
            'first_name' => 'Bad',
            'last_name' => 'Year',
            'course' => 'BSCS',
            'year_level' => 7,
        ])->assertStatus(400)->assertJsonValidationErrors('year_level');
    }

    public function test_duplicate_student_number_is_rejected(): void
    {
        $this->admin();
        Student::factory()->create(['student_number' => '2026333333']);

        $this->postJson('/api/v1/students', [
            'student_number' => '2026333333',
            'first_name' => 'Dup',
            'last_name' => 'Licate',
            'course' => 'BSCS',
            'year_level' => 1,
        ])->assertStatus(409)->assertJsonValidationErrors('student_number');
    }

    public function test_deleting_deactivates_without_removing_the_row(): void
    {
        $this->admin();
        $student = Student::factory()->create();

        $this->deleteJson("/api/v1/students/{$student->id}")
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        $fresh = $student->fresh();
        $this->assertFalse($fresh->is_active);
        $this->assertNotNull($fresh->deactivated_at);
        $this->assertDatabaseHas('audit_logs', ['action' => 'student.deactivate', 'entity_id' => $student->id]);
    }

    public function test_reactivation_clears_the_deactivated_timestamp(): void
    {
        $this->admin();
        $student = Student::factory()->inactive()->create();
        $this->assertFalse($student->is_active);

        $this->patchJson("/api/v1/students/{$student->id}", ['is_active' => true])
            ->assertOk()
            ->assertJsonPath('data.is_active', true);

        $fresh = $student->fresh();
        $this->assertTrue($fresh->is_active);
        $this->assertNull($fresh->deactivated_at);
    }

    public function test_update_persists_field_changes_and_writes_audit(): void
    {
        $this->admin();
        $student = Student::factory()->create(['course' => 'BSCS', 'year_level' => 1]);

        $this->patchJson("/api/v1/students/{$student->id}", ['course' => 'BSIT', 'year_level' => 4])
            ->assertOk();

        $this->assertDatabaseHas('students', ['id' => $student->id, 'course' => 'BSIT', 'year_level' => 4]);
        $this->assertDatabaseHas('audit_logs', ['action' => 'student.update', 'entity_id' => $student->id]);
    }
}

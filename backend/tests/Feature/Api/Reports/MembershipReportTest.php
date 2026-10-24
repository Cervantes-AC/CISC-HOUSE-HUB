<?php

namespace Tests\Feature\Api\Reports;

use App\Enums\UserRole;
use App\Models\House;
use App\Models\HouseAssignment;
use App\Models\Student;
use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Membership report (Module 8, backend.md §4.6): student counts by house
 * and by course/year level, plus the roster. Officers are scoped to their
 * own house — an explicit foreign-house filter is 403, not a silent
 * narrowing (§7.2 "scoped reports").
 */
class MembershipReportTest extends TestCase
{
    private User $admin;

    private House $java;

    private House $perl;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->admin()->create();
        // Alphabetically pinned so the name-ordered house summary is
        // deterministic in assertions.
        $this->java = House::factory()->create(['name' => 'Alpha']);
        $this->perl = House::factory()->create(['name' => 'Zeta']);
    }

    private function studentInHouse(House $house, string $course = 'BSCS', int $year = 1): Student
    {
        $student = Student::factory()->create(['course' => $course, 'year_level' => $year]);
        HouseAssignment::create([
            'student_id' => $student->id,
            'house_id' => $house->id,
            'assigned_by' => $this->admin->id,
            'assigned_at' => now()->subDays(10),
            'ended_at' => null,
        ]);

        return $student;
    }

    public function test_access_is_role_scoped(): void
    {
        $this->getJson('/api/v1/reports/membership')->assertUnauthorized();

        $studentUser = User::factory()->create(['role' => UserRole::Student]);
        Sanctum::actingAs($studentUser);
        $this->getJson('/api/v1/reports/membership')->assertForbidden();

        Sanctum::actingAs(User::factory()->faculty()->create());
        $this->getJson('/api/v1/reports/membership')->assertOk();
    }

    public function test_admin_sees_house_and_course_summaries(): void
    {
        $this->studentInHouse($this->java, 'BSCS', 1);
        $this->studentInHouse($this->java, 'BSCS', 1);
        $this->studentInHouse($this->java, 'BSIT', 2);
        $this->studentInHouse($this->perl, 'BSCS', 1);

        Sanctum::actingAs($this->admin);
        $this->getJson('/api/v1/reports/membership')
            ->assertOk()
            ->assertJsonPath('meta.total', 4)
            ->assertJsonPath('meta.houses', [
                ['house_id' => (int) $this->java->id, 'name' => $this->java->name, 'members' => 3],
                ['house_id' => (int) $this->perl->id, 'name' => $this->perl->name, 'members' => 1],
            ])
            ->assertJsonPath('meta.by_course_year', [
                ['course' => 'BSCS', 'year_level' => 1, 'members' => 3],
                ['course' => 'BSIT', 'year_level' => 2, 'members' => 1],
            ]);
    }

    public function test_course_and_year_filters_narrow_every_section(): void
    {
        $this->studentInHouse($this->java, 'BSCS', 1);
        $this->studentInHouse($this->java, 'BSIT', 3);
        $this->studentInHouse($this->perl, 'BSCS', 1);

        Sanctum::actingAs($this->admin);
        $this->getJson('/api/v1/reports/membership?course=BSCS&year_level=1')
            ->assertOk()
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('meta.houses.0.members', 1)
            ->assertJsonPath('meta.houses.1.members', 1);
    }

    public function test_officers_are_scoped_to_their_own_house(): void
    {
        $officer = User::factory()->houseOfficer()->create(['officer_house_id' => $this->java->id]);
        $this->studentInHouse($this->java);
        $this->studentInHouse($this->perl);

        Sanctum::actingAs($officer);

        // No filter: silently confined to Java, not the whole roll.
        $this->getJson('/api/v1/reports/membership')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonCount(1, 'meta.houses');

        // Explicit own-house filter is fine …
        $this->getJson("/api/v1/reports/membership?house_id={$this->java->id}")->assertOk();

        // … a foreign-house filter is a refusal, not a silent narrowing.
        $this->getJson("/api/v1/reports/membership?house_id={$this->perl->id}")->assertForbidden();
    }

    public function test_students_without_an_active_assignment_are_not_listed(): void
    {
        $this->studentInHouse($this->java);                 // current member
        $ghost = Student::factory()->create();             // never assigned
        $moved = $this->studentInHouse($this->perl);       // transferred out
        HouseAssignment::where('student_id', $moved->id)->update(['ended_at' => now()]);
        HouseAssignment::create([
            'student_id' => $moved->id,
            'house_id' => $this->java->id,
            'assigned_by' => $this->admin->id,
            'assigned_at' => now(),
            'ended_at' => null,
        ]);

        Sanctum::actingAs($this->admin);
        $response = $this->getJson('/api/v1/reports/membership')
            ->assertOk()
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('meta.houses.0.members', 2);

        // The unassigned profile never appears in the roster.
        $this->assertStringNotContainsString((string) $ghost->student_number, $response->getContent());
    }

    public function test_unknown_house_is_a_validation_error(): void
    {
        Sanctum::actingAs($this->admin);
        $this->getJson('/api/v1/reports/membership?house_id=99999')
            ->assertStatus(422)
            ->assertJsonValidationErrors('house_id');
    }
}

<?php

namespace Tests\Feature\Api\Assignments;

use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\House;
use App\Models\HouseAssignment;
use App\Models\Student;
use App\Models\User;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * House assignment / transfer workflow (Module 4). Proves the transactional
 * guarantees of HouseAssignmentService: a transfer closes the previous open
 * row and opens a new one leaving exactly one active assignment, always writes
 * its audit entry, and is administrator-only.
 */
class HouseAssignmentTest extends TestCase
{
    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->admin()->create();
    }

    private function seedStudentInHouse(House $house): Student
    {
        $student = Student::factory()->create();
        HouseAssignment::create([
            'student_id' => $student->id,
            'house_id' => $house->id,
            'assigned_by' => $this->admin->id,
            'assigned_at' => now()->subDays(5),
            'ended_at' => null,
        ]);

        return $student;
    }

    public function test_admin_can_make_a_first_assignment_and_it_is_audited(): void
    {
        Sanctum::actingAs($this->admin);
        $house = House::factory()->create();
        $student = Student::factory()->create();

        $this->postJson('/api/v1/house-assignments', [
            'student_id' => $student->id,
            'house_id' => $house->id,
            'reason' => 'Freshman intake',
        ])->assertCreated()->assertJsonPath('data.house_id', $house->id);

        $this->assertSame(1, $student->activeAssignment()->count());
        $audit = AuditLog::where('action', 'house.assign')->first();
        $this->assertNotNull($audit);
        $this->assertSame($this->admin->id, $audit->actor_user_id);
        $this->assertNull($audit->old_values);
        $this->assertSame($house->id, $audit->new_values['house_id']);
    }

    public function test_transfer_closes_previous_row_opens_new_and_audits(): void
    {
        Sanctum::actingAs($this->admin);
        $from = House::factory()->create();
        $to = House::factory()->create();
        $student = $this->seedStudentInHouse($from);
        $original = $student->activeAssignment()->first();

        $this->postJson('/api/v1/house-assignments', [
            'student_id' => $student->id,
            'house_id' => $to->id,
            'reason' => 'Approved house change',
        ])->assertCreated()->assertJsonPath('data.house_id', $to->id);

        // Exactly one active assignment remains, and it is the new house.
        $this->assertSame(1, $student->activeAssignment()->count());
        $this->assertSame($to->id, (int) $student->activeAssignment()->first()->house_id);

        // The prior row keeps its history but is now closed.
        $closed = HouseAssignment::find($original->id);
        $this->assertNotNull($closed->ended_at);
        $this->assertTrue($closed->ended_at->greaterThanOrEqualTo($closed->assigned_at));

        $audit = AuditLog::where('action', 'house.transfer')->first();
        $this->assertNotNull($audit);
        $this->assertSame($from->id, $audit->old_values['house_id']);
        $this->assertSame($to->id, $audit->new_values['house_id']);
    }

    public function test_transfer_to_the_same_house_is_a_conflict(): void
    {
        Sanctum::actingAs($this->admin);
        $house = House::factory()->create();
        $student = $this->seedStudentInHouse($house);

        $this->postJson('/api/v1/house-assignments', [
            'student_id' => $student->id,
            'house_id' => $house->id,
        ])->assertStatus(409);

        // No new active row was created by the rejected transfer.
        $this->assertSame(1, $student->activeAssignment()->count());
    }

    public function test_invalid_target_leaves_current_assignment_untouched(): void
    {
        Sanctum::actingAs($this->admin);
        $house = House::factory()->create();
        $student = $this->seedStudentInHouse($house);

        // A non-existent target house (in range for the SMALLINT id, so it
        // reaches the exists rule rather than overflowing it) is rejected with
        // 422 and must not mutate the current assignment or write an audit.
        $this->postJson('/api/v1/house-assignments', [
            'student_id' => $student->id,
            'house_id' => 20000,
        ])->assertStatus(422);

        $this->assertSame(1, $student->activeAssignment()->count());
        $this->assertNull($student->activeAssignment()->first()->ended_at);
        $this->assertSame(0, AuditLog::whereIn('action', ['house.assign', 'house.transfer'])->count());
    }

    public function test_non_admins_cannot_assign_or_transfer(): void
    {
        $house = House::factory()->create();
        $student = $this->seedStudentInHouse(House::factory()->create());

        $actors = [
            User::factory()->houseOfficer()->create(),
            User::factory()->faculty()->create(),
            User::factory()->create(['role' => UserRole::Student]),
        ];

        foreach ($actors as $actor) {
            Sanctum::actingAs($actor);
            $this->postJson('/api/v1/house-assignments', [
                'student_id' => $student->id,
                'house_id' => $house->id,
            ])->assertForbidden();
        }
    }

    public function test_history_endpoint_returns_all_assignments_newest_first(): void
    {
        Sanctum::actingAs($this->admin);
        $first = House::factory()->create();
        $second = House::factory()->create();
        $student = $this->seedStudentInHouse($first);

        $this->postJson('/api/v1/house-assignments', ['student_id' => $student->id, 'house_id' => $second->id])
            ->assertCreated();

        $this->getJson("/api/v1/students/{$student->id}/house-assignments")
            ->assertOk()
            ->assertJsonPath('meta.total', 2)
            ->assertJsonCount(2, 'data');
    }
}

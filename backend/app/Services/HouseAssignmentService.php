<?php

namespace App\Services;

use App\Models\HouseAssignment;
use App\Models\Student;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

/**
 * House assignment / transfer workflow (Module 4). A student may hold at most
 * one OPEN assignment (constraints.md §4.2), so a transfer must close the
 * current row's ended_at and open a new one atomically — never by deleting
 * history. The whole mutation, including its audit entry, runs inside a single
 * DB transaction (coding-standards §3.2.3, §7).
 */
class HouseAssignmentService
{
    public function __construct(private readonly AuditLogger $audit) {}

    /**
     * Assign a student to a house. When the student already has an active
     * assignment this performs a transfer (close + open); otherwise it is the
     * student's first assignment.
     *
     * @throws ConflictHttpException when the student is already in the target house
     */
    public function assign(
        Student $student,
        int $houseId,
        User $actor,
        ?string $reason = null,
        ?string $ip = null,
        ?string $platform = null,
    ): HouseAssignment {
        return DB::transaction(function () use ($student, $houseId, $actor, $reason, $ip, $platform) {
            // Lock the current open assignment (if any) so two concurrent
            // transfers of the same student cannot both see it as open.
            $current = $student->activeAssignment()->lockForUpdate()->first();

            if ($current !== null && (int) $current->house_id === $houseId) {
                throw new ConflictHttpException('The student is already assigned to this house.');
            }

            $previousHouseId = null;
            $previousAssignmentId = null;

            if ($current !== null) {
                $previousHouseId = (int) $current->house_id;
                $previousAssignmentId = (int) $current->id;
                $current->ended_at = now();
                $current->save();
            }

            $assignment = HouseAssignment::create([
                'student_id' => $student->id,
                'house_id' => $houseId,
                'assigned_by' => $actor->id,
                'assigned_at' => now(),
                'ended_at' => null,
                'reason' => $reason,
            ]);

            $isTransfer = $previousAssignmentId !== null;

            // Mandatory-path audit: if this insert fails the transaction rolls
            // back, so no assignment ever exists without its audit record.
            $this->audit->record(
                actor: $actor,
                action: $isTransfer ? 'house.transfer' : 'house.assign',
                entityType: 'house_assignment',
                entityId: (int) $assignment->id,
                old: $isTransfer
                    ? ['assignment_id' => $previousAssignmentId, 'house_id' => $previousHouseId]
                    : null,
                new: ['assignment_id' => (int) $assignment->id, 'student_id' => (int) $student->id, 'house_id' => $houseId],
                ip: $ip,
                platform: $platform,
            );

            return $assignment;
        });
    }
}

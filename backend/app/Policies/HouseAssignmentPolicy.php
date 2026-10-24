<?php

namespace App\Policies;

use App\Models\HouseAssignment;
use App\Models\Student;
use App\Models\User;

/**
 * Authorization for house assignments and transfers (Module 4). Assignments
 * are historical records: they are created/transferred but never edited or
 * deleted, so there is no update/delete ability here.
 *
 * Open decision (security-checklist): the permission matrix may later grant
 * house officers the ability to assign students into their OWN house; until
 * that is confirmed, assignment/transfer is administrator-only.
 */
class HouseAssignmentPolicy
{
    public function viewAny(User $actor): bool
    {
        return $actor->isAdmin() || $actor->isHouseOfficer() || $actor->isFaculty();
    }

    public function view(User $actor, HouseAssignment $assignment): bool
    {
        if ($actor->isAdmin() || $actor->isFaculty()) {
            return true;
        }

        if ($actor->isHouseOfficer()) {
            return (int) $assignment->house_id === (int) $actor->officer_house_id;
        }

        // A student account may see its own assignment history.
        $student = Student::find($assignment->student_id);

        return $student !== null
            && $student->user_id !== null
            && (int) $student->user_id === (int) $actor->id;
    }

    public function assign(User $actor): bool
    {
        return $actor->isAdmin();
    }
}

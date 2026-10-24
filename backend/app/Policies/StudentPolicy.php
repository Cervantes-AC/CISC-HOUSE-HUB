<?php

namespace App\Policies;

use App\Models\Student;
use App\Models\User;

/**
 * Authorization for student records (Module 1). Reads are scoped by role:
 * admins and faculty see every student; a house officer only sees students
 * currently in their own house; a student account sees only its own profile.
 * All mutations are administrator-only.
 */
class StudentPolicy
{
    public function viewAny(User $actor): bool
    {
        return $actor->isAdmin() || $actor->isHouseOfficer() || $actor->isFaculty();
    }

    public function view(User $actor, Student $student): bool
    {
        if ($actor->isAdmin() || $actor->isFaculty()) {
            return true;
        }

        if ($actor->isHouseOfficer()) {
            $houseId = $student->activeAssignment()->first()?->house_id;

            return $houseId !== null && (int) $houseId === (int) $actor->officer_house_id;
        }

        // A student account may see the profile bound to its own user id.
        return $student->user_id !== null && (int) $student->user_id === (int) $actor->id;
    }

    public function create(User $actor): bool
    {
        return $actor->isAdmin();
    }

    public function update(User $actor): bool
    {
        return $actor->isAdmin();
    }

    public function delete(User $actor): bool
    {
        return $actor->isAdmin();
    }
}

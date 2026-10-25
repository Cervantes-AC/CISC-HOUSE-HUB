<?php

namespace App\Policies;

use App\Models\User;

/**
 * Authorization for user accounts. Only administrators may browse the user
 * directory; finer per-role data scoping arrives with each feature module.
 */
class UserPolicy
{
    public function viewAny(User $actor): bool
    {
        return $actor->isAdmin();
    }

    public function view(User $actor, User $target): bool
    {
        return $actor->isAdmin() || $actor->isHouseOfficer();
    }

    /** Role and activation changes are administrator-only. */
    public function update(User $actor, User $target): bool
    {
        return $actor->isAdmin();
    }
}

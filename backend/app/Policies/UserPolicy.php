<?php

namespace App\Policies;

use App\Models\User;

/**
 * Authorization for user accounts. Only administrators browse the directory
 * and drive lifecycle changes. `view` is tightened to admin-or-self (D-12):
 * previously any house officer could fetch any single account by id, an
 * IDOR-shaped inconsistency now closed. Every ability is enforced server-side,
 * never by hiding UI.
 */
class UserPolicy
{
    public function viewAny(User $actor): bool
    {
        return $actor->isAdmin();
    }

    public function view(User $actor, User $target): bool
    {
        return $actor->isAdmin() || $actor->id === $target->id;
    }

    /** Account creation is administrator-only (D-07); non-admins create nothing. */
    public function create(User $actor): bool
    {
        return $actor->isAdmin();
    }

    /** Role and activation changes are administrator-only. */
    public function update(User $actor, User $target): bool
    {
        return $actor->isAdmin();
    }

    public function approve(User $actor, User $target): bool
    {
        return $actor->isAdmin();
    }

    public function reject(User $actor, User $target): bool
    {
        return $actor->isAdmin();
    }

    /**
     * Temporary withdrawal of access (D-05). Administrator-only, and an
     * administrator can never suspend their own account: that is the same
     * lock-out the legacy PATCH guard refuses, enforced again here so the
     * dedicated endpoint cannot bypass it.
     */
    public function suspend(User $actor, User $target): bool
    {
        return $actor->isAdmin() && $actor->id !== $target->id;
    }

    /**
     * Restore a suspended or deactivated account (D-05). Self-restoration is
     * refused for the same lock-out reason as `suspend`.
     */
    public function reactivate(User $actor, User $target): bool
    {
        return $actor->isAdmin() && $actor->id !== $target->id;
    }

    public function changeRole(User $actor, User $target): bool
    {
        return $actor->isAdmin();
    }

    public function changeStatus(User $actor, User $target): bool
    {
        return $actor->isAdmin();
    }

    /** Admin-initiated password reset (D-11); the token is never returned. */
    public function sendPasswordReset(User $actor, User $target): bool
    {
        return $actor->isAdmin();
    }

    /** Explicit member→student record provisioning (D-17). */
    public function linkStudentRecord(User $actor, User $target): bool
    {
        return $actor->isAdmin();
    }
}

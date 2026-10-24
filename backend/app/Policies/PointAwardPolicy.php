<?php

namespace App\Policies;

use App\Models\PointAward;
use App\Models\User;

/**
 * Authorization for the point ledger (Module 5). backend.md §7.2:
 * "Award/reverse points — Administrator: Allow; House Officer: only if
 * authorized; Faculty/Student: Deny". Following the Phase 3/4 precedent,
 * "authorized" is read as: an officer may award and void only within the
 * house they manage; everything else is admin-only. Reading the ledger
 * is open to all authenticated roles (standings are house-level, not
 * personal, data — transparency is part of the house competition).
 */
class PointAwardPolicy
{
    public function viewAny(User $actor): bool
    {
        return true;
    }

    /**
     * Granting an award. A not-yet-validated house target (null) is waved
     * through to the Form Request, where the required rule rejects it with
     * 422 — authorization only ever denies concrete, scoped targets.
     */
    public function grant(User $actor, ?int $houseId): bool
    {
        if ($actor->isAdmin()) {
            return true;
        }

        if (! $actor->isHouseOfficer()) {
            return false;
        }

        return $houseId === null
            || ($actor->officer_house_id !== null
                && $houseId === (int) $actor->officer_house_id);
    }

    /** Voiding an existing ledger row: admin, or the row's house officer. */
    public function void(User $actor, PointAward $award): bool
    {
        if ($actor->isAdmin()) {
            return true;
        }

        return $actor->isHouseOfficer()
            && $award->house_id !== null
            && (int) $award->house_id === (int) $actor->officer_house_id;
    }
}

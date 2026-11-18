<?php

namespace App\Policies;

use App\Models\Attendance;
use App\Models\Event;
use App\Models\User;

/**
 * Authorization for attendance (Module 4). Listing is scoped by the
 * controller (a student sees only their own rows, an officer only their
 * house's rows); manual recording is limited to admins and house officers;
 * QR check-in is only for student accounts (the service then validates
 * eligibility and logs every attempt). Corrections are allowed for admins
 * and — within their own house — the responsible officer.
 */
class AttendancePolicy
{
    public function viewAny(User $actor): bool
    {
        return true;
    }

    /**
     * Manual recording: admin, or the officer of a house that participates in
     * the event. Previously this ignored $event and granted every officer the
     * ability to record against ANY event — the single house-scoping hole
     * (audit finding A-6), now closed to match EventPolicy::displayQr (D-15).
     */
    public function record(User $actor, Event $event): bool
    {
        if ($actor->isAdmin()) {
            return true;
        }

        if (! $actor->isHouseOfficer()) {
            return false;
        }

        // Officers of the creating account, or of a participating house.
        if ((int) $event->created_by === (int) $actor->id) {
            return true;
        }

        return $actor->officer_house_id !== null
            && $event->houses()->where('house_id', $actor->officer_house_id)->exists();
    }

    /** QR check-in: student accounts only; per-attempt rules live in the service. */
    public function checkIn(User $actor): bool
    {
        return $actor->isStudent();
    }

    /** Correction (removal) of an existing record. */
    public function correct(User $actor, Attendance $attendance): bool
    {
        if ($actor->isAdmin()) {
            return true;
        }

        return $actor->isHouseOfficer()
            && $attendance->house_id !== null
            && (int) $attendance->house_id === (int) $actor->officer_house_id;
    }
}

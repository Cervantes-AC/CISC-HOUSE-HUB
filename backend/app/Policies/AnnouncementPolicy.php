<?php

namespace App\Policies;

use App\Models\Announcement;
use App\Models\Student;
use App\Models\User;

/**
 * Authorization for announcements (Module 9). backend.md §4.9: create,
 * edit, publish and archive. Admins manage everything; house officers may
 * author and manage only announcements pinned to their own house (the
 * Phase 4/5 precedent for "authorized houses/events") — general
 * (all-house) announcements stay an administrator prerogative. Faculty
 * and students are read-only, and drafts are visible only to admins and
 * their author. Audience filtering for the feed lives in the controller.
 */
class AnnouncementPolicy
{
    public function viewAny(User $actor): bool
    {
        return true;
    }

    public function view(User $actor, Announcement $announcement): bool
    {
        if ($actor->isAdmin()) {
            return true;
        }

        // Drafts: author (and admin, above) only.
        if ($announcement->isDraft() && $announcement->author_id !== $actor->id) {
            return false;
        }

        if ($announcement->house_id === null) {
            return true; // general announcements reach everyone
        }

        if ($actor->isFaculty()) {
            return true; // staff may review any house's notice
        }

        if ($actor->isHouseOfficer()) {
            return $actor->officer_house_id !== null
                && (int) $actor->officer_house_id === (int) $announcement->house_id;
        }

        // Students: only their active house (or general) — read here,
        // enforced by the feed filter and this mirror for single reads.
        if ($actor->isStudent()) {
            /** @var Student|null $profile */
            $profile = $actor->student()->first();
            $assignment = $profile?->currentHouseAssignment;

            return $assignment !== null
                && (int) $assignment->house_id === (int) $announcement->house_id;
        }

        return false;
    }

    /** Creating: admin any target, officer only their own house. */
    public function create(User $actor, ?int $houseId): bool
    {
        if ($actor->isAdmin()) {
            return true;
        }

        if (! $actor->isHouseOfficer()) {
            return false;
        }

        // Unvalidated null defers to the Form Request (422), like Phase 5.
        return $houseId === null
            || ($actor->officer_house_id !== null && $houseId === (int) $actor->officer_house_id);
    }

    public function update(User $actor, Announcement $announcement): bool
    {
        if ($actor->isAdmin()) {
            return true;
        }

        return $announcement->author_id === $actor->id
            && $this->createsOwnHouseContent($actor, $announcement);
    }

    public function publish(User $actor, Announcement $announcement): bool
    {
        return $this->update($actor, $announcement);
    }

    public function archive(User $actor, Announcement $announcement): bool
    {
        return $this->update($actor, $announcement);
    }

    /** Officers may only manage house-pinned content they authored. */
    private function createsOwnHouseContent(User $actor, Announcement $announcement): bool
    {
        if ($actor->isAdmin()) {
            return true;
        }

        return $actor->isHouseOfficer()
            && $announcement->house_id !== null
            && $actor->officer_house_id !== null
            && (int) $actor->officer_house_id === (int) $announcement->house_id;
    }
}

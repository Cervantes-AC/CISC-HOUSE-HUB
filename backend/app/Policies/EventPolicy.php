<?php

namespace App\Policies;

use App\Enums\EventStatus;
use App\Models\Event;
use App\Models\User;

/**
 * Authorization for events (Module 3). Every authenticated role may see
 * published events; drafts are visible only to admins and the creator.
 * Administrators manage all events; a house officer may manage only the
 * events they created (which the Form Request pins to their own house).
 * Whether officers beyond their own events should manage house events is an
 * open decision tracked in docs/security-checklist.md §5.
 */
class EventPolicy
{
    public function viewAny(User $actor): bool
    {
        return true;
    }

    public function view(User $actor, Event $event): bool
    {
        if ($event->status !== EventStatus::Draft) {
            return true;
        }

        return $actor->isAdmin() || (int) $event->created_by === (int) $actor->id;
    }

    public function create(User $actor): bool
    {
        return $actor->isAdmin() || $actor->isHouseOfficer();
    }

    public function update(User $actor, Event $event): bool
    {
        return $actor->isAdmin() || (
            $actor->isHouseOfficer() && (int) $event->created_by === (int) $actor->id
        );
    }

    public function delete(User $actor, Event $event): bool
    {
        // Only administrators may retire an event; attendance history that
        // already references it blocks the delete (FK) — see controller.
        return $actor->isAdmin();
    }

    /** Who may see the rotating QR token for display at the venue. */
    public function displayQr(User $actor, Event $event): bool
    {
        if ($actor->isAdmin()) {
            return true;
        }

        if ($actor->isHouseOfficer() || $actor->isFaculty()) {
            return (int) $event->created_by === (int) $actor->id
                || $actor->officer_house_id !== null
                && $event->houses()->where('house_id', $actor->officer_house_id)->exists();
        }

        return false;
    }
}

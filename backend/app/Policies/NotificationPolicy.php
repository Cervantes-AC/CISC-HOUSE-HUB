<?php

namespace App\Policies;

use App\Models\Notification;
use App\Models\User;

/**
 * Authorization for the notification inbox (Module 9, backend.md §6.2):
 * "Only own notifications" — for reading and for marking read. Nobody,
 * including admins, browses another user's inbox; the controller also
 * hard-scopes every query to the authenticated user.
 */
class NotificationPolicy
{
    public function viewAny(User $actor): bool
    {
        return true;
    }

    public function view(User $actor, Notification $notification): bool
    {
        return (int) $notification->user_id === (int) $actor->id;
    }

    /** Marking read is idempotent and only ever allowed on own rows. */
    public function markRead(User $actor, Notification $notification): bool
    {
        return $this->view($actor, $notification);
    }
}

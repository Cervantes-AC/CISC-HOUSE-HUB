<?php

namespace App\Enums;

/**
 * Event lifecycle status. Values match the PostgreSQL event_status enum
 * exactly (constraints.md §4.10); transitions are validated in EventPolicy /
 * EventController::status().
 */
enum EventStatus: string
{
    case Draft = 'draft';
    case Scheduled = 'scheduled';
    case Ongoing = 'ongoing';
    case Completed = 'completed';
    case Cancelled = 'cancelled';

    /** Allowed target statuses from this status (lifecycle rules, backend.md §4.3). */
    public function allowedTransitions(): array
    {
        return match ($this) {
            self::Draft => [self::Scheduled, self::Cancelled],
            self::Scheduled => [self::Ongoing, self::Cancelled],
            self::Ongoing => [self::Completed, self::Cancelled],
            self::Completed, self::Cancelled => [],
        };
    }

    public function canTransitionTo(self $target): bool
    {
        return in_array($target, $this->allowedTransitions(), true);
    }
}

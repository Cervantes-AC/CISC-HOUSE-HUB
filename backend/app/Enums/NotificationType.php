<?php

namespace App\Enums;

/**
 * PHP mirror of the PostgreSQL notification_type enum
 * (2026_10_25_000100_create_schema_types.php). Values must stay exactly
 * in sync with the database type.
 */
enum NotificationType: string
{
    case Announcement = 'announcement';
    case EventCreated = 'event_created';
    case EventReminder = 'event_reminder';
    case PointsAwarded = 'points_awarded';
    case System = 'system';

    public function label(): string
    {
        return match ($this) {
            self::Announcement => 'Announcement',
            self::EventCreated => 'New event',
            self::EventReminder => 'Event reminder',
            self::PointsAwarded => 'Points awarded',
            self::System => 'System',
        };
    }
}

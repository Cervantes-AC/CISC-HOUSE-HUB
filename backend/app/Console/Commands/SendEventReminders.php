<?php

namespace App\Console\Commands;

use App\Enums\EventStatus;
use App\Enums\NotificationType;
use App\Models\Event;
use App\Services\NotificationService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Event reminders (backend.md §4.9 "notify users about upcoming events").
 * Runs from the scheduler; for every scheduled event starting within the
 * look-ahead window that has not been reminded yet, fans out one
 * event_reminder row per audience member. Idempotent per event, so a
 * missed schedule tick cannot double-deliver reminders.
 */
class SendEventReminders extends Command
{
    protected $signature = 'notifications:event-reminders {--hours=24 : Look-ahead window in hours}';

    protected $description = 'Fan out in-app reminders for events starting within the look-ahead window';

    public function handle(NotificationService $notifications): int
    {
        $hours = max(1, (int) $this->option('hours'));
        $windowEnd = now()->addHours($hours);

        $pending = Event::query()
            ->where('status', EventStatus::Scheduled->value)
            ->where('starts_at', '>', now())
            ->where('starts_at', '<=', $windowEnd)
            ->whereNotExists(function ($query) {
                $query->select(DB::raw(1))
                    ->from('notifications')
                    ->whereColumn('notifications.event_id', 'events.id')
                    ->where('notifications.type', NotificationType::EventReminder->value);
            })
            ->with('houses')
            ->get();

        foreach ($pending as $event) {
            $count = $notifications->notify(
                $event->houses->pluck('id')->isEmpty()
                    ? $notifications->audienceIdsForHouse(null)
                    : $event->houses
                        ->flatMap(fn ($house) => $notifications->audienceIdsForHouse((int) $house->id))
                        ->unique()
                        ->values()
                        ->all(),
                NotificationType::EventReminder,
                "Reminder: {$event->title} starts ".strtolower($event->starts_at->diffForHumans()),
                $event->venue_name,
                eventId: (int) $event->id,
            );

            $this->info("Event #{$event->id}: {$count} reminder(s) queued for {$event->starts_at->toIso8601String()}");
        }

        return self::SUCCESS;
    }
}

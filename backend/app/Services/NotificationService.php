<?php

namespace App\Services;

use App\Enums\NotificationType;
use App\Enums\UserRole;
use App\Models\Event;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Notification fan-out (Module 9). In-app rows only — the approved schema
 * ships no email/SMS channels (constraints.md §3 keeps them out of scope
 * until explicitly approved). One row per recipient; audience is derived
 * server-side from roles and active house assignments, never from the
 * request payload.
 */
class NotificationService
{
    /** User ids allowed to see content for $houseId (null = everyone). */
    public function audienceIdsForHouse(?int $houseId): array
    {
        if ($houseId === null) {
            return DB::table('users')->where('is_active', true)->pluck('id')->all();
        }

        // Admins always receive house news.
        $adminIds = DB::table('users')
            ->where('is_active', true)
            ->where('role', UserRole::Admin->value)
            ->pluck('id');

        // The house's own officer.
        $officerIds = DB::table('users')
            ->where('is_active', true)
            ->where('role', UserRole::HouseOfficer->value)
            ->where('officer_house_id', $houseId)
            ->pluck('id');

        // Student accounts with an active assignment into the house.
        $studentIds = DB::table('users')
            ->where('is_active', true)
            ->where('role', UserRole::Student->value)
            ->whereIn('id', function (Builder $query) use ($houseId): void {
                $query->select('students.user_id')
                    ->from('students')
                    ->join('house_assignments', 'house_assignments.student_id', '=', 'students.id')
                    ->whereNull('house_assignments.ended_at')
                    ->where('house_assignments.house_id', $houseId)
                    ->where('students.is_active', true);
            })
            ->pluck('id');

        return $adminIds->merge($officerIds)->merge($studentIds)->unique()->values()->all();
    }

    /**
     * Insert one inbox row per recipient. Callers run this inside their
     * own DB::transaction when delivery must commit with the change.
     *
     * @param  list<int>  $userIds
     */
    public function notify(
        array $userIds,
        NotificationType $type,
        string $title,
        ?string $body = null,
        ?int $announcementId = null,
        ?int $eventId = null,
    ): int {
        $now = now();

        $rows = collect($userIds)->unique()
            ->map(fn ($id) => [
                'user_id' => (int) $id,
                'type' => $type->value,
                'title' => $title,
                'body' => $body,
                'announcement_id' => $announcementId,
                'event_id' => $eventId,
                'scheduled_for' => $now,
                'created_at' => $now,
            ])
            ->all();

        if ($rows === []) {
            return 0;
        }

        foreach (array_chunk($rows, 500) as $chunk) {
            DB::table('notifications')->insert($chunk);
        }

        return count($rows);
    }

    /** Notify the audience of every house invited to the event. */
    public function notifyEventCreated(Event $event): int
    {
        $houseIds = $event->houses()->pluck('houses.id')->map(fn ($id) => (int) $id);

        $audience = $houseIds->isEmpty()
            ? $this->audienceIdsForHouse(null)
            : $houseIds->flatMap(fn (int $h) => $this->audienceIdsForHouse($h))->unique()->values()->all();

        return $this->notify(
            $audience,
            NotificationType::EventCreated,
            "New event: {$event->title}",
            $event->description !== null ? mb_substr((string) $event->description, 0, 500) : null,
            eventId: (int) $event->id,
        );
    }

    /** Notify the awarded house's audience about a point award. */
    public function notifyPointsAwarded(int $houseId, string $title, ?string $body = null): int
    {
        return $this->notify(
            $this->audienceIdsForHouse($houseId),
            NotificationType::PointsAwarded,
            $title,
            $body,
        );
    }
}

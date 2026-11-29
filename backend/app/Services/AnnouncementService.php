<?php

namespace App\Services;

use App\Enums\NotificationType;
use App\Models\Announcement;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Announcement lifecycle (Module 9): draft → publish → archive. Every
 * mutation commits atomically with its audit entry (coding-standards
 * §7); publishing additionally fans out in-app notification rows to the
 * derived audience inside the same transaction, so a published
 * announcement and its deliveries can never diverge. There is no delete:
 * history stays intact (backend.md §5.3 restricted-deletion preference).
 */
class AnnouncementService
{
    public function __construct(
        private readonly AuditLogger $audit,
        private readonly NotificationService $notifications,
    ) {}

    public function create(User $actor, array $data, ?string $ip = null, ?string $platform = null): Announcement
    {
        return DB::transaction(function () use ($actor, $data, $ip, $platform): Announcement {
            $announcement = Announcement::create([
                'title' => $data['title'],
                'body' => $data['body'],
                'house_id' => $data['house_id'] ?? null,
                'is_pinned' => (bool) ($data['is_pinned'] ?? false),
                'author_id' => $actor->id,
                'expires_at' => $data['expires_at'] ?? null,
            ]);

            $this->audit->record(
                actor: $actor,
                action: 'announcement.create',
                entityType: 'announcement',
                entityId: (int) $announcement->id,
                new: $this->snapshot($announcement),
                ip: $ip,
                platform: $platform,
            );

            return $announcement;
        });
    }

    public function update(User $actor, Announcement $announcement, array $data, ?string $ip = null, ?string $platform = null): Announcement
    {
        return DB::transaction(function () use ($actor, $announcement, $data, $ip, $platform): Announcement {
            $old = $this->snapshot($announcement);

            $announcement->fill([
                ...array_intersect_key($data, array_flip(['title', 'body', 'is_pinned', 'expires_at'])),
                ...array_key_exists('house_id', $data) ? ['house_id' => $data['house_id']] : [],
            ])->save();

            $this->audit->record(
                actor: $actor,
                action: 'announcement.update',
                entityType: 'announcement',
                entityId: (int) $announcement->id,
                old: $old,
                new: $this->snapshot($announcement),
                ip: $ip,
                platform: $platform,
            );

            return $announcement->refresh();
        });
    }

    /** Publish a draft: stamp published_at and deliver notifications. */
    public function publish(User $actor, Announcement $announcement, ?string $ip = null, ?string $platform = null): Announcement
    {
        return DB::transaction(function () use ($actor, $announcement, $ip, $platform): Announcement {
            /** @var Announcement $locked */
            $locked = Announcement::whereKey($announcement->id)->lockForUpdate()->firstOrFail();

            if (! $locked->isDraft()) {
                throw new ConflictHttpException('Only drafts can be published; this announcement is already live.');
            }

            $locked->forceFill(['published_at' => now()])->save();

            $delivered = $this->notifications->notify(
                $this->notifications->audienceIdsForHouse(
                    $locked->house_id !== null ? (int) $locked->house_id : null
                ),
                NotificationType::Announcement,
                $locked->title,
                mb_substr($locked->body, 0, 500),
                announcementId: (int) $locked->id,
            );

            $this->audit->record(
                actor: $actor,
                action: 'announcement.publish',
                entityType: 'announcement',
                entityId: (int) $locked->id,
                new: [...$this->snapshot($locked), 'notifications_delivered' => $delivered],
                ip: $ip,
                platform: $platform,
            );

            return $locked;
        });
    }

    /** Archive: expire immediately, leaving the row and history intact. */
    public function archive(User $actor, Announcement $announcement, ?string $ip = null, ?string $platform = null): Announcement
    {
        return DB::transaction(function () use ($actor, $announcement, $ip, $platform): Announcement {
            /** @var Announcement $locked */
            $locked = Announcement::whereKey($announcement->id)->lockForUpdate()->firstOrFail();

            if ($locked->isDraft()) {
                throw new HttpException(422, 'Drafts are not archived; publish or leave them as drafts.');
            }

            $old = $this->snapshot($locked);
            // Timestamps are stored to the second and announcements_expiry needs
            // expires_at > published_at, so a same-second archive lands one second later.
            $locked->forceFill(['expires_at' => now()->max($locked->published_at->copy()->addSecond())])->save();

            $this->audit->record(
                actor: $actor,
                action: 'announcement.archive',
                entityType: 'announcement',
                entityId: (int) $locked->id,
                old: $old,
                new: $this->snapshot($locked),
                ip: $ip,
                platform: $platform,
            );

            return $locked;
        });
    }

    /**
     * @return array<string, mixed>
     */
    private function snapshot(Announcement $announcement): array
    {
        return [
            'title' => $announcement->title,
            'house_id' => $announcement->house_id !== null ? (int) $announcement->house_id : null,
            'is_pinned' => $announcement->is_pinned,
            'published_at' => $announcement->published_at?->toIso8601String(),
            'expires_at' => $announcement->expires_at?->toIso8601String(),
        ];
    }
}

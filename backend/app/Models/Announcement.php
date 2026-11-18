<?php

namespace App\Models;

use Database\Factories\AnnouncementFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Announcement (Module 9, backend.md §4.9). published_at NULL = draft;
 * house_id NULL = every house. There is no delete path — the lifecycle is
 * draft → publish → archive, and archiving sets expires_at to the archive
 * instant so the row leaves the active feed while history stays intact.
 */
class Announcement extends Model
{
    /** @use HasFactory<AnnouncementFactory> */
    use HasFactory;

    protected $fillable = [
        'title',
        'body',
        'house_id',
        'is_pinned',
        'author_id',
        'published_at',
        'expires_at',
    ];

    protected function casts(): array
    {
        return [
            'is_pinned' => 'boolean',
            'published_at' => 'datetime',
            'expires_at' => 'datetime',
        ];
    }

    public function house(): BelongsTo
    {
        return $this->belongsTo(House::class);
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }

    public function notifications(): HasMany
    {
        return $this->hasMany(Notification::class);
    }

    public function isDraft(): bool
    {
        return $this->published_at === null;
    }

    public function isArchived(): bool
    {
        return $this->expires_at !== null && $this->expires_at->isPast();
    }

    /** Published, not (yet) archived/expired — what the normal feed shows. */
    public function isActive(): bool
    {
        return ! $this->isDraft()
            && ($this->expires_at === null || $this->expires_at->isFuture());
    }
}

<?php

namespace App\Http\Resources;

use App\Models\Announcement;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @param  Announcement  $resource
 */
class AnnouncementResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (int) $this->id,
            'title' => $this->title,
            'body' => $this->body,
            'house_id' => $this->house_id !== null ? (int) $this->house_id : null,
            'house' => new HouseResource($this->whenLoaded('house')),
            'is_pinned' => $this->is_pinned,
            'author_id' => (int) $this->author_id,
            'author' => new UserResource($this->whenLoaded('author')),
            'published_at' => $this->published_at?->toIso8601String(),
            'expires_at' => $this->expires_at?->toIso8601String(),
            'is_draft' => $this->isDraft(),
            'is_active' => $this->isActive(),
            'is_archived' => $this->isArchived(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}

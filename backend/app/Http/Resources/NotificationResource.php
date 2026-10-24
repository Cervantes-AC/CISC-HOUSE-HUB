<?php

namespace App\Http\Resources;

use App\Models\Notification;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @param  Notification  $resource
 */
class NotificationResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (int) $this->id,
            'type' => $this->type->value,
            'title' => $this->title,
            'body' => $this->body,
            'announcement_id' => $this->announcement_id !== null ? (int) $this->announcement_id : null,
            'event_id' => $this->event_id !== null ? (int) $this->event_id : null,
            'scheduled_for' => $this->scheduled_for?->toIso8601String(),
            'read_at' => $this->read_at?->toIso8601String(),
            'is_read' => $this->isRead(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}

<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Event payload. qr_secret is never included (server-only by definition,
 * constraints.md §5); participating houses appear when eager-loaded.
 */
class EventResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (int) $this->id,
            'title' => $this->title,
            'description' => $this->description,
            'venue_name' => $this->venue_name,
            'venue_latitude' => $this->venue_latitude,
            'venue_longitude' => $this->venue_longitude,
            'geofence_radius_m' => $this->geofence_radius_m,
            'max_gps_accuracy_m' => $this->max_gps_accuracy_m,
            'starts_at' => $this->starts_at?->toIso8601String(),
            'ends_at' => $this->ends_at?->toIso8601String(),
            'checkin_opens_at' => $this->checkin_opens_at?->toIso8601String(),
            'checkin_closes_at' => $this->checkin_closes_at?->toIso8601String(),
            'status' => $this->status?->value,
            'qr_rotation_secs' => $this->qr_rotation_secs,
            'created_by' => (int) $this->created_by,
            'houses' => $this->whenLoaded(
                'houses',
                fn () => $this->houses->map(fn ($house) => new HouseResource($house))
            ),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}

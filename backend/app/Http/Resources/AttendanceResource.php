<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * One attendance record. Only derived location data (distance/accuracy) is
 * exposed — never raw coordinates (constraints.md §5).
 */
class AttendanceResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (int) $this->id,
            'event_id' => (int) $this->event_id,
            'student_id' => (int) $this->student_id,
            'house_id' => (int) $this->house_id,
            'method' => $this->method?->value,
            'checked_in_at' => $this->checked_in_at?->toIso8601String(),
            'distance_m' => $this->distance_m,
            'gps_accuracy_m' => $this->gps_accuracy_m,
            'recorded_by' => $this->recorded_by !== null ? (int) $this->recorded_by : null,
            'manual_reason' => $this->manual_reason,
            'student' => $this->whenLoaded('student', fn () => [
                'student_number' => $this->student?->student_number,
                'name' => trim("{$this->student?->first_name} {$this->student?->last_name}"),
            ]),
            'event' => $this->whenLoaded('event', fn () => [
                'id' => (int) $this->event->id,
                'title' => $this->event->title,
                'venue_name' => $this->event->venue_name,
                'starts_at' => $this->event->starts_at?->toIso8601String(),
            ]),
            'house' => $this->whenLoaded('house', fn () => new HouseResource($this->house)),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}

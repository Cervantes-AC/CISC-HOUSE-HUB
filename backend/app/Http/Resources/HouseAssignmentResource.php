<?php

namespace App\Http\Resources;

use App\Models\HouseAssignment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin HouseAssignment
 */
class HouseAssignmentResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'student_id' => $this->student_id,
            'house_id' => $this->house_id,
            'house_name' => $this->whenLoaded('house', fn () => $this->house?->name),
            'assigned_by' => $this->assigned_by,
            'assigned_at' => $this->assigned_at?->toIso8601String(),
            'ended_at' => $this->ended_at?->toIso8601String(),
            'reason' => $this->reason,
            'is_current' => $this->ended_at === null,
        ];
    }
}

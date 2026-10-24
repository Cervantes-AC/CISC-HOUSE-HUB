<?php

namespace App\Http\Resources;

use App\Models\Student;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Student
 */
class StudentResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'student_number' => $this->student_number,
            'user_id' => $this->user_id,
            'first_name' => $this->first_name,
            'middle_name' => $this->middle_name,
            'last_name' => $this->last_name,
            'full_name' => trim("{$this->first_name} ".($this->middle_name ? $this->middle_name.' ' : '').$this->last_name),
            'course' => $this->course,
            'year_level' => $this->year_level,
            'is_active' => $this->is_active,
            'deactivated_at' => $this->deactivated_at?->toIso8601String(),
            // Current house, present only when currentHouseAssignment was eager loaded.
            'house' => $this->when(
                $this->relationLoaded('currentHouseAssignment') && $this->currentHouseAssignment !== null,
                function () {
                    $assignment = $this->currentHouseAssignment;

                    return [
                        'assignment_id' => $assignment->id,
                        'house_id' => $assignment->house_id,
                        'house_name' => $assignment->relationLoaded('house') ? $assignment->house?->name : null,
                        'assigned_at' => $assignment->assigned_at?->toIso8601String(),
                    ];
                },
            ),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}

<?php

namespace App\Http\Resources;

use App\Models\PointRule;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Point rule output (Module 5).
 *
 * @property PointRule $resource
 */
class PointRuleResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (int) $this->resource->id,
            'name' => $this->resource->name,
            'description' => $this->resource->description,
            'points' => (int) $this->resource->points,
            'is_active' => (bool) $this->resource->is_active,
            'created_by' => $this->resource->created_by !== null ? (int) $this->resource->created_by : null,
            'created_at' => $this->resource->created_at?->toIso8601String(),
            'updated_at' => $this->resource->updated_at?->toIso8601String(),
            'creator' => new UserResource($this->whenLoaded('creator')),
        ];
    }
}

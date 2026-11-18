<?php

namespace App\Http\Resources;

use App\Models\PointAward;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Point ledger row output (Module 5). Void data is shown as-is — a voided
 * row stays visible so totals remain explainable (constraints.md §4.6).
 *
 * @property PointAward $resource
 */
class PointAwardResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (int) $this->resource->id,
            'house_id' => (int) $this->resource->house_id,
            'event_id' => $this->resource->event_id !== null ? (int) $this->resource->event_id : null,
            'rule_id' => $this->resource->rule_id !== null ? (int) $this->resource->rule_id : null,
            'points' => (int) $this->resource->points,
            'remarks' => $this->resource->remarks,
            'awarded_by' => (int) $this->resource->awarded_by,
            'awarded_at' => $this->resource->awarded_at?->toIso8601String(),
            'voided_at' => $this->resource->voided_at?->toIso8601String(),
            'voided_by' => $this->resource->voided_by !== null ? (int) $this->resource->voided_by : null,
            'void_reason' => $this->resource->void_reason,
            'house' => new HouseResource($this->whenLoaded('house')),
            'event' => new EventResource($this->whenLoaded('event')),
            'rule' => new PointRuleResource($this->whenLoaded('rule')),
        ];
    }
}

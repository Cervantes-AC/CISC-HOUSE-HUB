<?php

namespace App\Http\Resources;

use App\Models\AuditLog;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @param  AuditLog  $resource
 */
class AuditLogResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (int) $this->id,
            'action' => $this->action,
            'entity_type' => $this->entity_type,
            'entity_id' => $this->entity_id !== null ? (int) $this->entity_id : null,
            'actor' => new UserResource($this->whenLoaded('actor')),
            'actor_user_id' => $this->actor_user_id !== null ? (int) $this->actor_user_id : null,
            'old_values' => $this->old_values,
            'new_values' => $this->new_values,
            'ip_address' => $this->ip_address,
            'client_platform' => $this->client_platform,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}

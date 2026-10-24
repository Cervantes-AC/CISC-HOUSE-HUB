<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\User;

/**
 * The single place every audit entry is written (coding-standards §3.2.6, §7).
 * Controllers and domain services call this rather than touching the table
 * directly, so actor/action/entity/old/new/IP/platform stay uniform.
 *
 * Callers are expected to invoke record() inside the same DB::transaction as
 * the change it describes: audit writes are mandatory-path, so a failed insert
 * must roll the business change back with it (§7).
 */
class AuditLogger
{
    public function record(
        User $actor,
        string $action,
        string $entityType,
        ?int $entityId,
        ?array $old = null,
        ?array $new = null,
        ?string $ip = null,
        ?string $platform = null,
    ): AuditLog {
        return AuditLog::create([
            'actor_user_id' => $actor->id,
            'action' => $action,
            'entity_type' => $entityType,
            'entity_id' => $entityId,
            'old_values' => $old,
            'new_values' => $new,
            'ip_address' => $ip,
            'client_platform' => $platform,
        ]);
    }
}

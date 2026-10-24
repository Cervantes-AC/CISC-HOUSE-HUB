<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Append-only audit trail (Module 10). A database trigger rejects UPDATE and
 * DELETE on this table, so records written here are immutable
 * (constraints.md §4.7). Created only through App\Services\AuditLogger —
 * never ad-hoc.
 */
class AuditLog extends Model
{
    // created_at is maintained by Eloquent; there is no updated_at column.
    public $timestamps = true;

    const UPDATED_AT = null;

    protected $table = 'audit_logs';

    protected $fillable = [
        'actor_user_id',
        'action',
        'entity_type',
        'entity_id',
        'old_values',
        'new_values',
        'ip_address',
        'client_platform',
    ];

    protected function casts(): array
    {
        return [
            'old_values' => 'array',
            'new_values' => 'array',
            'created_at' => 'datetime',
        ];
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_user_id');
    }
}

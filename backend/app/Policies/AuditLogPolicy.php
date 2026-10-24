<?php

namespace App\Policies;

use App\Models\AuditLog;
use App\Models\User;

/**
 * Audit trail reads (backend.md §7.2: "View audit logs — Allow admin;
 * officer only if explicitly permitted; faculty/student deny"). The
 * "explicitly permitted" clause is an open matrix decision, so officers
 * are denied until a stakeholder grants it.
 */
class AuditLogPolicy
{
    public function viewAny(User $actor): bool
    {
        return $actor->isAdmin();
    }

    public function view(User $actor, AuditLog $auditLog): bool
    {
        return $actor->isAdmin();
    }
}
